/**
 * Config for `npm run ui:score` (scripts/ui-score.mjs runs it). Chromium only:
 * layout-shift (CLS) entries exist only there. Own port and deps cache.
 */
import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.UI_SCORE_PORT) || 5191
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: '.',
  testMatch: 'capture.spec.ts',
  // One output dir per port: parallel captures in one worktree otherwise race on the shared
  // default and fail with `browserContext.close: ENOENT test-results/.playwright-artifacts-*`.
  outputDir: `../test-results/ui-score-${port}`,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: Number(process.env.UI_SCORE_WORKERS) || 3,
  reporter: [['line']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    deviceScaleFactor: Number(process.env.UI_SCORE_DPR) || 2,
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [{ name: 'chromium' }],
  webServer: {
    command: 'npx vite --mode mock',
    cwd: '../..',
    env: { DEV_PORT: String(port) },
    url: baseURL,
    // Reuse only on purpose (E2E_REUSE=1): another worktree's server may hold the port.
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 60_000,
  },
})
