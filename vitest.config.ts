import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.{ts,tsx}'],
      // The client and the site's users are in the UK, so dates are tested on UK time
      // whatever time zone the CI runner uses.
      env: { TZ: 'Europe/London' },
    },
  })
);
