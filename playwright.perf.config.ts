/**
 * Perf budget (docs/perf/PERF-BASELINE-2026-12-05.md): `pnpm run test:perf`. Builds the
 * production-like perf bundle (minified, mock API), serves it, and fails when a budget is
 * exceeded. Chromium only, CPU throttled 4x (a mid phone). One worker: timings need a quiet
 * machine. Raise a budget only with a measured reason in the doc.
 */
import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.PERF_PORT) || 5714

export default defineConfig({
  testDir: './e2e-perf',
  // One output dir per port: parallel workers in one worktree otherwise race on the shared
  // default and fail with `browserContext.close: ENOENT test-results/.playwright-artifacts-*`.
  outputDir: `test-results/e2e-perf-${port}`,
  timeout: 120_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  },
  webServer: {
    // pnpm is the package manager here: npm is not guaranteed to exist next to it.
    command: `pnpm run perf:build && npx vite preview --mode mock --port ${port} --strictPort`,
    env: { PERF_BUILD: '1' },
    url: `http://localhost:${port}`,
    reuseExistingServer: process.env.PERF_REUSE === '1',
    timeout: 240_000,
  },
})
