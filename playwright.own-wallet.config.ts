import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

// Smoke tests against `npm run dev:browser` (Telegram mocked; `?web=1` skips the
// mock). Every network call is answered by the test: no backend, no TronGrid.
const PORT = Number(process.env.E2E_PORT ?? 5198)

export default defineConfig({
  testDir: './e2e',
  testMatch: ['own-wallet*.spec.ts'],
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `https://localhost:${PORT}`,
    ...devices['Pixel 7'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // dev:browser serves HTTPS with a self-signed certificate.
    ignoreHTTPSErrors: true,
  },
  webServer: {
    command: `npm run dev:browser -- --port ${PORT} --strictPort`,
    url: `https://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
    ignoreHTTPSErrors: true,
    env: { VITE_WC_PROJECT_ID: '' },
  },
})
