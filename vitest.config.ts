import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Unit tests only (no Vite app plugins). Playwright smoke: e2e/, see playwright.config.ts.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The Tron kernel (223 KB gzipped) loads on demand in the app; tests load it once.
    setupFiles: ['src/test/tron-kernel.ts'],
  },
})
