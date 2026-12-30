import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:43351'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: 'list',
  forbidOnly: true,
  use: {
    baseURL,
    viewport: { width: process.env.SPEC26_MOBILE === '1' ? 360 : 1280, height: 900 },
    channel: 'chrome',
    locale: 'pt-BR',
    timezoneId: 'America/Bahia',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 43351 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
})
