// Browser tests for EventInvito (see README.md in this folder).
// Starts its own API (on a throwaway database) and the React app, then clicks through the site.
const { defineConfig, devices } = require('@playwright/test')
const { API_PORT, CLIENT_PORT, CONTROL_PORT } = require('./harness/settings')

module.exports = defineConfig({
  testDir: './tests',
  // One at a time: the tests share one database, and some check totals on the admin page
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './harness/global-setup.js',
  use: {
    baseURL: `http://localhost:${CLIENT_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'en-GB',
    timezoneId: 'Asia/Colombo',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    // The pages guests open on their phones, at phone size
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /guest-pages|qr-reply|phone/ },
  ],
  webServer: [
    {
      command: 'node harness/server.js',
      url: `http://127.0.0.1:${CONTROL_PORT}/health`,
      timeout: 180_000, // the first run downloads MongoDB (~100 MB) for the throwaway database
      reuseExistingServer: false,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      command: `npx vite --port ${CLIENT_PORT} --strictPort`,
      cwd: '../client',
      url: `http://localhost:${CLIENT_PORT}`,
      env: { VITE_API_PROXY: `http://localhost:${API_PORT}` },
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
})
