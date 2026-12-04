// Playwright configuration for the end-to-end (E2E) tests.
// `webServer` boots BOTH the API (with a fresh e2e database) and the React
// app before the tests run, then shuts them down afterwards.
const { defineConfig, devices } = require('@playwright/test');

const API_PORT = 4100;
const WEB_PORT = 5180;
const isCI = Boolean(process.env.CI);

module.exports = defineConfig({
  testDir: './e2e/tests',
  // Tests share one database, so run them one at a time for predictable stock levels.
  fullyParallel: false,
  workers: 1,
  retries: isCI ? 1 : 0,
  forbidOnly: isCI, // fail CI if someone leaves test.only in the code
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run start:e2e -w server',
      url: `http://localhost:${API_PORT}/api/health`,
      env: { PORT: String(API_PORT), CLIENT_ORIGIN: `http://localhost:${WEB_PORT}` },
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
    {
      command: `npm run dev -w client -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_API_PROXY: `http://localhost:${API_PORT}` },
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
  ],
});

module.exports.API_URL = `http://localhost:${API_PORT}/api`;
