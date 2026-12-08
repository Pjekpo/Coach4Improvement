import { expect, type Page } from '@playwright/test';

/** Header + sign up / log in modal. */
export class AuthUi {
  constructor(private readonly page: Page) {}

  readonly modal = () => this.page.locator('.auth-embed-card');

  async openFromHeader() {
    await this.page.getByRole('banner').getByRole('button', { name: 'Sign Up', exact: true }).click();
    await expect(this.modal()).toBeVisible();
  }

  async switchToLogin() {
    await this.modal().getByRole('tablist').getByRole('button', { name: 'Log in' }).click();
    await expect(this.modal().getByText('Welcome back')).toBeVisible();
  }

  async logIn(email: string, password: string) {
    await this.modal().getByPlaceholder('name@company.com').fill(email);
    await this.modal().getByPlaceholder('Enter your password', { exact: true }).fill(password);
    await this.modal().getByRole('button', { name: 'Log In', exact: true }).click();
  }

  async signUp(name: string, email: string, password: string, confirm = password) {
    await this.modal().getByPlaceholder('Your name').fill(name);
    await this.modal().getByPlaceholder('name@company.com').fill(email);
    await this.modal().getByPlaceholder('Enter your password', { exact: true }).fill(password);
    await this.modal().getByPlaceholder('Re-enter your password', { exact: true }).fill(confirm);
    await this.modal().getByRole('button', { name: 'Sign Up', exact: true }).click();
  }
}

/** /booking page. */
export class BookingUi {
  constructor(private readonly page: Page) {}

  async open() {
    await this.page.goto('/booking');
    await expect(this.page.getByRole('heading', { name: 'Book Your Consultation' })).toBeVisible();
  }

  day(dayOfMonth: number) {
    return this.page.getByRole('gridcell', { name: String(dayOfMonth), exact: true });
  }

  slot(time: string) {
    return this.page.getByRole('button', { name: new RegExp(`^${time}`) });
  }

  async fillDetails({
    name = 'Jane Doe',
    phone = '+44 7123 456789',
    service = 'CQC mock inspection',
    notes = '',
  } = {}) {
    await this.page.getByLabel('Full name').fill(name);
    await this.page.getByLabel('Phone number').fill(phone);
    await this.page.getByLabel('What service do you need?').fill(service);
    if (notes) await this.page.getByLabel('Additional information').fill(notes);
  }

  submitButton() {
    return this.page.getByRole('button', { name: 'Book consultation' });
  }
}

export const toast = (page: Page, text: string | RegExp) =>
  page.locator('[data-sonner-toast]').filter({ hasText: text });

export const errorToasts = (page: Page) => page.locator('[data-sonner-toast][data-type="error"]');
