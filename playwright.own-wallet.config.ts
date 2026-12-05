import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

// Smoke tests against `npm run dev:browser` (Telegram mocked; `?web=1` skips the
// mock). Every network call is answered by the test: no backend, no TronGrid.
// Own port variable: `npm run test:e2e` runs both configs, and E2E_PORT belongs to the mock-mode one.
const PORT = Number(process.env.E2E_OWN_WALLET_PORT ?? 5198)

export default defineConfig({
  testDir: './e2e',
  // One output dir per port: parallel workers in one worktree otherwise race on the shared
  // default and fail with `browserContext.close: ENOENT test-results/.playwright-artifacts-*`.
  outputDir: `test-results/e2e-own-wallet-${PORT}`,
  // own-wallet-shots.spec.ts is a screenshot harness, not a gate: it runs only with E2E_SHOTS_DIR set.
  testMatch: process.env.E2E_SHOTS_DIR ? ['own-wallet-shots.spec.ts'] : ['own-wallet.spec.ts'],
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
    // Reuse only on purpose (E2E_REUSE=1): another worktree's server may hold the port.
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 120_000,
    ignoreHTTPSErrors: true,
    env: { VITE_WC_PROJECT_ID: '' },
  },
})
