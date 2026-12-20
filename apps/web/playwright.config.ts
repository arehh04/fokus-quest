import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests run against the whole stack: `docker compose up -d --build`, then `npm run e2e`.
 * APP_URL defaults to the compose web port. CHROME_PATH points at an installed Chrome when the
 * Playwright browsers are not downloaded.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  // Baselines are keyed by screen and viewport only, so they do not depend on the operating system.
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  use: {
    baseURL: process.env.APP_URL ?? 'http://localhost:8080',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
});
