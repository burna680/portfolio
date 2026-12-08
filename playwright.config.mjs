import { defineConfig } from '@playwright/test';
const port = Number(process.env.PORTFOLIO_PORT || 1313);
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: Number(process.env.PORTFOLIO_TEST_WORKERS || 1),
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {},
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
  },
  webServer: { command: 'node scripts/serve.mjs', url: `http://127.0.0.1:${port}`, reuseExistingServer: false, timeout: 15_000 },
});
