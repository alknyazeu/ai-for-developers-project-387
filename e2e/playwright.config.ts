import { defineConfig, devices } from '@playwright/test'

const port = 18090

/** Runs against the built jar with its real clock (ADR-0005). */
export default defineConfig({
  testDir: 'tests',
  // Bookings are shared by all event types, so scenarios must not run at the same time.
  workers: 1,
  // A repeat would hide a rare failure.
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${port}`,
    locale: 'ru-RU',
    // Far from the owner: the time on the pages must not depend on the browser (ADR-0006).
    timezoneId: 'Pacific/Honolulu',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'java -jar ../backend/build/libs/calendar.jar',
    env: { PORT: String(port) },
    url: `http://localhost:${port}/actuator/health`,
    // Data lives in the memory of the process: a new one starts empty.
    reuseExistingServer: false,
  },
})
