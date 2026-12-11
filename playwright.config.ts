import { defineConfig, devices } from '@playwright/test';

const port = 4329;
const feedPort = 4330;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    // A stand-in for the lodge's Google Calendar feed.
    {
      command: 'node tests/e2e/calendar-feed-server.ts',
      url: `http://127.0.0.1:${feedPort}/basic.ics`,
      reuseExistingServer: !process.env.CI,
    },
    // Serves the built Worker (run `npm run build` first), the same code that is deployed.
    {
      command: `npm run preview -- --var CALENDAR_ICS_URL:http://127.0.0.1:${feedPort}/basic.ics`,
      url: `http://localhost:${port}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
