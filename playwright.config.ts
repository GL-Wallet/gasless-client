/**
 * Playwright smoke tests in mock mode (spec 017). `npm run test:e2e`.
 * Starts its own mock server on E2E_PORT (default 5190, own deps cache) unless one
 * is already running there. Screenshots: SCREENSHOT_DIR (default test-results/screenshots).
 */
import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT) || 5190
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: './e2e',
  // One output dir per port: parallel workers in one worktree otherwise race on the shared
  // default and fail with `browserContext.close: ENOENT test-results/.playwright-artifacts-*`.
  outputDir: `test-results/e2e-${port}`,
  testIgnore: ['ui-score/**', 'own-wallet*.spec.ts'], // own-wallet specs: playwright.own-wallet.config.ts (dev:browser + fake TronLink)
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // Firefox gets slow with many parallel pages on one dev server.
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    trace: 'retain-on-failure',
    // End states only: no half-finished animations in screenshots, stable click targets.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'npx vite --mode mock',
    env: { DEV_PORT: String(port) },
    url: baseURL,
    // Reuse only on purpose (E2E_REUSE=1): another worktree's server may hold the port.
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 60_000,
  },
})
