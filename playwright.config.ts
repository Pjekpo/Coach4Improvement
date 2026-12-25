import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/**
 * E2E tests run against a production build served by `vite preview`.
 * Supabase and Formspree are mocked per test (see tests/e2e/support/backend-mock.ts),
 * so the suite never touches the live database or sends real emails.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/e2e-junit.xml' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // The client and her customers are in the UK.
    timezoneId: 'Europe/London',
    locale: 'en-GB',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // Set PW_CHANNEL=chrome to use an installed Google Chrome instead of Playwright's Chromium.
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined },
    },
  ],
  webServer: {
    command: `npx vite build --outDir .e2e-build --emptyOutDir && node scripts/prerender.mjs .e2e-build && npx vite preview --outDir .e2e-build --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-key',
      VITE_SUPABASE_REDIRECT_URL: `http://localhost:${PORT}/auth/callback`,
      BROWSER: 'none',
    },
  },
});
