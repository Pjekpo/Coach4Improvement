import { expect, test, type Page } from '@playwright/test';
import { BackendMock, makeUser, seedSession, type BookingRow } from './support/backend-mock';
import { BookingUi, toast } from './support/pages';

const jane = makeUser('jane@carehome.co.uk', { name: 'Jane' });
const ALL_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

const fullDay = (day: string): BookingRow[] =>
  ALL_SLOTS.map((time_slot) => ({ date: `${day}T00:00:00.000Z`, time_slot }));

// Monday 11 January 2027, 09:00 UK time (GMT). Calendar opens on January 2027.
const WINTER_MORNING = new Date('2027-01-11T09:00:00Z');

async function signedInBookingPage(
  page: Page,
  backend: BackendMock,
  { now = WINTER_MORNING, user = jane } = {}
) {
  await page.clock.setFixedTime(now);
  await seedSession(page, user, now.getTime());
  await backend.install(page);
  const booking = new BookingUi(page);
  await booking.open();
  return booking;
}

test.describe('Booking gate', () => {
  test('asks visitors to sign in before they can book', async ({ page }) => {
    await page.clock.setFixedTime(WINTER_MORNING);
    await new BackendMock().install(page);
    const booking = new BookingUi(page);
    await booking.open();

    await expect(page.getByText('Sign in or create an account to choose a date')).toBeVisible();
    await expect(page.getByLabel('Full name')).toBeDisabled();

    await page.getByRole('button', { name: 'Sign in or create account' }).click();
    await expect(page.getByText('Create your account', { exact: true })).toBeVisible();
  });

  test('asks signed-in users to verify their email first', async ({ page }) => {
    const unverified = makeUser('new@carehome.co.uk', { confirmed: false });
    await signedInBookingPage(page, new BackendMock(), { user: unverified });

    await expect(page.getByText('Please verify your email to proceed with booking.')).toBeVisible();
  });
});

test.describe('Booking a consultation', () => {
  test('saves the booking and emails the coach', async ({ page }) => {
    const backend = new BackendMock();
    const booking = await signedInBookingPage(page, backend);

    await booking.day(20).click();
    await booking.slot('10:00').click();
    await booking.fillDetails({ notes: 'Two sites in Preston' });
    await booking.submitButton().click();

    await expect(toast(page, 'Booking confirmed!')).toBeVisible();
    expect(backend.insertRequests).toEqual([
      {
        date: '2027-01-20T00:00:00.000Z',
        time_slot: '10:00',
        full_name: 'Jane Doe',
        phone: '+44 7123 456789',
        notes: 'Service requested: CQC mock inspection\nAdditional info: Two sites in Preston',
        user_id: jane.id,
      },
    ]);

    await expect.poll(() => backend.formspreeRequests.length).toBe(1);
    const email = backend.formspreeRequests[0];
    for (const field of ['20 Jan 2027', '10:00', 'Jane Doe', jane.email, 'CQC mock inspection']) {
      expect(email).toContain(field);
    }

    // The slot just taken is shown as booked straight away.
    await expect(booking.slot('10:00')).toHaveText('10:00 (booked)');
  });

  test('greys out slots that are already booked', async ({ page }) => {
    const backend = new BackendMock({ bookings: [{ date: '2027-01-20T00:00:00.000Z', time_slot: '09:00' }] });
    const booking = await signedInBookingPage(page, backend);

    await booking.day(20).click();

    await expect(booking.slot('09:00')).toHaveText('09:00 (booked)');
    await expect(booking.slot('09:00')).toBeDisabled();
    await expect(booking.slot('10:00')).toBeEnabled();
  });

  test('shows every slot as booked on a fully booked day', async ({ page }) => {
    const booking = await signedInBookingPage(page, new BackendMock({ bookings: fullDay('2027-01-21') }));

    await booking.day(21).click();

    await expect(page.getByText('All time slots are booked for this date.')).toBeVisible();
    for (const time of ALL_SLOTS) {
      await expect(booking.slot(time)).toBeDisabled();
    }
  });

  test('does not offer days in the past', async ({ page }) => {
    const booking = await signedInBookingPage(page, new BackendMock());

    await expect(booking.day(8)).toBeDisabled();
    await expect(booking.day(11)).toBeEnabled();
  });

  test('stops and explains when a required field is missing', async ({ page }) => {
    const backend = new BackendMock();
    const booking = await signedInBookingPage(page, backend);

    await booking.day(20).click();
    await booking.slot('10:00').click();
    await booking.fillDetails({ name: '' });
    await booking.submitButton().click();

    await expect(toast(page, 'Full name is required')).toBeVisible();
    expect(backend.insertRequests).toHaveLength(0);
  });

  test('warns when someone else books the slot first', async ({ page }) => {
    const backend = new BackendMock({ slotTakenOnSubmit: true });
    const booking = await signedInBookingPage(page, backend);

    await booking.day(20).click();
    await booking.slot('10:00').click();
    await booking.fillDetails();
    await booking.submitButton().click();

    await expect(toast(page, 'That time slot was just booked. Please choose another.')).toBeVisible();
    expect(backend.insertRequests).toHaveLength(0);
  });

  test('keeps the booking when the email notification fails', async ({ page }) => {
    const backend = new BackendMock({ formspreeStatus: 500 });
    const booking = await signedInBookingPage(page, backend);

    await booking.day(20).click();
    await booking.slot('10:00').click();
    await booking.fillDetails();
    await booking.submitButton().click();

    await expect(toast(page, 'Booking confirmed!')).toBeVisible();
    await expect(toast(page, 'Booking saved, but we could not send the email notification.')).toBeVisible();
    expect(backend.bookings).toHaveLength(1);
  });
});

test.describe('Known defects', () => {
  test('DEF-01: a summer booking is saved on the day the client picked', async ({ page }) => {
    test.fail(true, 'DEF-01: toISOString() shifts BST dates back one day');
    const backend = new BackendMock();
    // 1 June 2027, 09:00 BST
    const booking = await signedInBookingPage(page, backend, { now: new Date('2027-06-01T08:00:00Z') });

    await booking.day(15).click();
    await booking.slot('10:00').click();
    await booking.fillDetails();
    await booking.submitButton().click();
    await expect(toast(page, 'Booking confirmed!')).toBeVisible();

    expect(String(backend.insertRequests[0]?.date)).toMatch(/^2027-06-15/);
  });

  test('DEF-02: double-clicking Book consultation sends one booking', async ({ page }) => {
    test.fail(true, 'DEF-02: the button has no in-flight guard');
    const backend = new BackendMock({ availabilityCheckDelayMs: 400 });
    const booking = await signedInBookingPage(page, backend);

    await booking.day(20).click();
    await booking.slot('10:00').click();
    await booking.fillDetails();
    await booking.submitButton().dblclick();

    await expect(toast(page, 'Booking confirmed!')).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(backend.insertRequests).toHaveLength(1);
  });

  test('DEF-11: a fully booked day is greyed out in the calendar', async ({ page }) => {
    test.fail(true, 'DEF-11: react-day-picker v8 ignores the "dates" key, so only past days are disabled');
    const booking = await signedInBookingPage(page, new BackendMock({ bookings: fullDay('2027-01-21') }));

    await expect(booking.day(22)).toBeEnabled();
    await expect(booking.day(21)).toBeDisabled({ timeout: 2_000 });
  });

  test('DEF-03: slots that have already passed today cannot be booked', async ({ page }) => {
    test.fail(true, 'DEF-03: only the date is checked, not the time');
    // Monday 11 January 2027, 15:30 GMT
    const booking = await signedInBookingPage(page, new BackendMock(), { now: new Date('2027-01-11T15:30:00Z') });

    await booking.day(11).click();

    await expect(booking.slot('09:00')).toBeDisabled({ timeout: 2_000 });
  });
});
