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

export const toast = (page: Page, text: string | RegExp) =>
  page.locator('[data-sonner-toast]').filter({ hasText: text });

export const errorToasts = (page: Page) => page.locator('[data-sonner-toast][data-type="error"]');
