import { expect, test } from '@playwright/test';
import { BackendMock } from './support/backend-mock';

// The booking page was removed: every consultation button now opens the contact form.
test.describe('Consultation buttons', () => {
  test.beforeEach(async ({ page }) => {
    await new BackendMock().install(page);
  });

  const cases = [
    { from: '/', button: 'Book Consultation' },
    { from: '/services', button: 'Book Now' },
    { from: '/services', button: 'Book Free Consultation' },
  ];

  for (const { from, button } of cases) {
    test(`"${button}" on ${from} opens the contact form`, async ({ page }) => {
      await page.goto(from);
      await page.getByRole('button', { name: button, exact: true }).first().click();
      await expect(page).toHaveURL(/\/contact$/);
      await expect(page.getByRole('button', { name: 'Send Message' })).toBeVisible();
    });
  }

  test('an old /booking link goes to the contact form', async ({ page }) => {
    await page.goto('/booking');
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole('button', { name: 'Send Message' })).toBeVisible();
  });
});
