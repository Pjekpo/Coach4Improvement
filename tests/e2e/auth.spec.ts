import { expect, test } from '@playwright/test';
import { BackendMock, SESSION_STORAGE_KEY, makeUser } from './support/backend-mock';
import { AuthUi, errorToasts, toast } from './support/pages';

const jane = makeUser('jane@carehome.co.uk', { name: 'Jane' });
const PASSWORD = 'Correct-Horse-9';

test.describe('Log in', () => {
  test('signs in with a valid email and password', async ({ page }) => {
    await new BackendMock().addUser(jane, PASSWORD).install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.switchToLogin();
    await auth.logIn(jane.email, PASSWORD);

    await expect(toast(page, 'Signed in successfully')).toBeVisible();
    await expect(auth.modal()).toBeHidden();
    const header = page.getByRole('banner');
    await expect(header.getByText('Welcome, Jane')).toBeVisible();
    await expect(header.getByRole('button', { name: 'Sign Out' })).toBeVisible();
  });

  test('shows the Supabase message for a wrong password and stays signed out', async ({ page }) => {
    await new BackendMock().addUser(jane, PASSWORD).install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.switchToLogin();
    await auth.logIn(jane.email, 'wrong-password');

    await expect(toast(page, 'Invalid login credentials')).toBeVisible();
    await expect(auth.modal()).toBeVisible();
    await expect(page.getByRole('banner').getByText(/^Welcome, /)).toHaveCount(0);
  });

  test('asks users who have not confirmed their email to do so', async ({ page }) => {
    const unconfirmed = makeUser('new@carehome.co.uk', { confirmed: false });
    await new BackendMock({ requireEmailConfirmation: true }).addUser(unconfirmed, PASSWORD).install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.switchToLogin();
    await auth.logIn(unconfirmed.email, PASSWORD);

    await expect(toast(page, 'Confirm your email')).toBeVisible();
  });

  test('signs out and clears the stored session', async ({ page }) => {
    await new BackendMock().addUser(jane, PASSWORD).install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.switchToLogin();
    await auth.logIn(jane.email, PASSWORD);
    await page.getByRole('banner').getByRole('button', { name: 'Sign Out' }).click();

    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign Up' })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), SESSION_STORAGE_KEY)).toBeNull();
  });
});

test.describe('Sign up', () => {
  test('stops before calling Supabase when the passwords do not match', async ({ page }) => {
    const backend = await new BackendMock().install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.signUp('Sam', 'sam@carehome.co.uk', PASSWORD, 'Different-1');

    await expect(toast(page, 'Passwords do not match')).toBeVisible();
    expect(backend.signupRequests).toHaveLength(0);
  });

  test('creates the account and signs straight in when confirmation is off', async ({ page }) => {
    const backend = await new BackendMock().install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.signUp('Sam', 'sam@carehome.co.uk', PASSWORD);

    await expect(toast(page, 'Account created and signed in.')).toBeVisible();
    await expect(page.getByRole('banner').getByText('Welcome, Sam')).toBeVisible();
    expect(backend.signupRequests[0]).toMatchObject({
      email: 'sam@carehome.co.uk',
      data: { display_name: 'Sam' },
    });
  });

  test('DEF-05: a successful sign-up with email confirmation on does not show an error', async ({ page }) => {
    test.fail(true, 'DEF-05: sign-up succeeds, then the instant log-in fails and shows an error toast');
    await new BackendMock({ requireEmailConfirmation: true }).install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();
    await auth.signUp('Sam', 'sam@carehome.co.uk', PASSWORD);

    await expect(page.locator('[data-sonner-toast]').first()).toBeVisible();
    await expect(errorToasts(page)).toHaveCount(0, { timeout: 2_000 });
  });
});

test.describe('Accessibility', () => {
  test('DEF-10: the Sign up / Log in switch is exposed as tabs', async ({ page }) => {
    test.fail(true, 'DEF-10: role="tablist" contains plain buttons, not role="tab"');
    await new BackendMock().install(page);
    const auth = new AuthUi(page);

    await page.goto('/');
    await auth.openFromHeader();

    await expect(auth.modal().getByRole('tab', { name: 'Log in' })).toBeVisible({ timeout: 2_000 });
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('DEF-06: the menu button has an accessible name', async ({ page }) => {
      test.fail(true, 'DEF-06: icon-only menu button has no aria-label');
      await new BackendMock().install(page);
      await page.goto('/');

      await expect(page.getByRole('button', { name: /menu/i })).toBeVisible({ timeout: 2_000 });
    });
  });
});
