import { describe, expect, it } from 'vitest';
import {
  availableSlotsFor,
  bookingSchema,
  buildBookingNotes,
  buildBookingPayload,
  buildSlotMap,
  dateKey,
  formspreeDateLabel,
  fullyBookedDates,
  isFullyBooked,
  normalizeSlot,
  timeSlots,
} from './booking';

// Local midnight, which is what the calendar (react-day-picker) hands back.
const winterDay = new Date(2027, 0, 20); // 20 Jan 2027, GMT
const summerDay = new Date(2027, 5, 15); // 15 Jun 2027, BST

const validInput = {
  date: winterDay,
  timeSlot: '10:00',
  fullName: 'Jane Doe',
  phone: '+44 7123 456789',
  serviceNeed: 'CQC mock inspection',
};

describe('time slots', () => {
  it('offers nine hourly slots from 09:00 to 17:00', () => {
    expect(timeSlots).toEqual(['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00']);
  });
});

describe('normalizeSlot', () => {
  it('keeps a real slot and trims spaces', () => {
    expect(normalizeSlot(' 10:00 ')).toBe('10:00');
  });

  it.each([null, undefined, '', '   '])('treats %j as a whole-day block', (value) => {
    expect(normalizeSlot(value)).toBe('ALL');
  });
});

describe('isFullyBooked', () => {
  it('is true when the whole day is blocked', () => {
    expect(isFullyBooked(new Set(['ALL']))).toBe(true);
  });

  it('is true when every slot is taken', () => {
    expect(isFullyBooked(new Set(timeSlots))).toBe(true);
  });

  it('is false while at least one slot is free', () => {
    expect(isFullyBooked(new Set(timeSlots.slice(1)))).toBe(false);
  });
});

describe('buildSlotMap and fullyBookedDates', () => {
  const rows = [
    { date: '2027-01-20T00:00:00.000Z', time_slot: '09:00' },
    { date: '2027-01-20', time_slot: '10:00' },
    { date: '2027-01-21', time_slot: null },
    { date: null, time_slot: '11:00' },
  ];

  it('groups booked slots by calendar day', () => {
    const map = buildSlotMap(rows);
    expect(Object.keys(map).sort()).toEqual(['2027-01-20', '2027-01-21']);
    expect([...map['2027-01-20']].sort()).toEqual(['09:00', '10:00']);
    expect([...map['2027-01-21']]).toEqual(['ALL']);
  });

  it('only marks days with no free slots as unavailable', () => {
    expect([...fullyBookedDates(buildSlotMap(rows))]).toEqual(['2027-01-21']);
  });
});

describe('availableSlotsFor', () => {
  const map = buildSlotMap([
    { date: '2027-01-20', time_slot: '09:00' },
    { date: '2027-01-21', time_slot: null },
  ]);

  it('returns every slot before a date is chosen', () => {
    expect(availableSlotsFor(undefined, map)).toEqual(timeSlots);
  });

  it('removes slots that are already booked', () => {
    expect(availableSlotsFor(winterDay, map)).toEqual(timeSlots.slice(1));
  });

  it('returns nothing for a day blocked out completely', () => {
    expect(availableSlotsFor(new Date(2027, 0, 21), map)).toEqual([]);
  });
});

describe('dateKey', () => {
  it('keys a winter (GMT) date to the same calendar day', () => {
    expect(dateKey(winterDay)).toBe('2027-01-20');
  });

  // DEF-01: toISOString() converts to UTC, so local midnight in BST becomes 23:00 the day before.
  it.fails('DEF-01: keys a summer (BST) date to the same calendar day', () => {
    expect(dateKey(summerDay)).toBe('2027-06-15');
  });
});

describe('bookingSchema', () => {
  it('accepts a complete booking', () => {
    expect(bookingSchema.safeParse(validInput).success).toBe(true);
  });

  it.each([
    ['timeSlot', 'Choose a time slot'],
    ['fullName', 'Full name is required'],
    ['phone', 'Phone number is required'],
    ['serviceNeed', 'Please tell us what you need'],
  ])('rejects an empty %s with "%s"', (field, message) => {
    const result = bookingSchema.safeParse({ ...validInput, [field]: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it('rejects a booking with no date', () => {
    expect(bookingSchema.safeParse({ ...validInput, date: undefined }).success).toBe(false);
  });

  // DEF-04: min(1) counts spaces, so blank-looking values reach the database.
  it.fails('DEF-04: rejects a name made only of spaces', () => {
    expect(bookingSchema.safeParse({ ...validInput, fullName: '   ' }).success).toBe(false);
  });

  it.fails('DEF-04: rejects a phone number with no digits', () => {
    expect(bookingSchema.safeParse({ ...validInput, phone: 'call me' }).success).toBe(false);
  });
});

describe('buildBookingPayload', () => {
  it('maps the form onto the bookings table columns', () => {
    const payload = buildBookingPayload({ ...validInput, notes: 'Two sites' }, 'user-123');
    expect(payload).toEqual({
      date: '2027-01-20T00:00:00.000Z',
      time_slot: '10:00',
      full_name: 'Jane Doe',
      phone: '+44 7123 456789',
      notes: 'Service requested: CQC mock inspection\nAdditional info: Two sites',
      user_id: 'user-123',
    });
  });

  it('leaves out the additional info line when there are no notes', () => {
    expect(buildBookingNotes('Governance review')).toBe('Service requested: Governance review');
  });

  it.fails('DEF-01: stores a summer booking against the day the client picked', () => {
    const payload = buildBookingPayload({ ...validInput, date: summerDay }, null);
    expect(payload.date.startsWith('2027-06-15')).toBe(true);
  });
});

describe('formspreeDateLabel', () => {
  it('formats the date the way the email shows it', () => {
    expect(formspreeDateLabel(winterDay)).toBe('20 Jan 2027');
    expect(formspreeDateLabel(summerDay)).toBe('15 Jun 2027');
  });
});
