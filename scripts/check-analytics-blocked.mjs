// Regression check (P1): the app must render when a blocker drops analytics scripts.
// Firefox Enhanced Tracking Protection / uBlock block URLs containing "analytics"; a static
// import of @telegram-apps/analytics used to blank the whole Mini App.
//
// Run against a dev server started WITH a token, so the SDK import is attempted:
//   VITE_TELEGRAM_ANALYTICS_TOKEN=test npm run dev:browser
//   BASE=https://localhost:5173 node scripts/check-analytics-blocked.mjs
// Needs Playwright (npm i -D playwright; npx playwright install chromium).
import process from 'node:process'
import { chromium, devices } from 'playwright'

const base = process.env.BASE || 'https://localhost:5173'
const browser = await chromium.launch()
const page = await browser.newPage({ ...devices['iPhone 13'], ignoreHTTPSErrors: true })
const blocked = []
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
await page.route(/analytics|\/tga-|\/ph-/i, (route) => {
  blocked.push(route.request().url())
  return route.abort('blockedbyclient')
})
await page.goto(`${base}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
const text = ((await page.locator('#root').textContent()) ?? '').trim()
await browser.close()

console.log(`blocked ${blocked.length} request(s):`, blocked.map(u => u.replace(base, '')))
if (!text || pageErrors.length) {
  console.error('FAIL: white screen or page error with analytics blocked', pageErrors)
  process.exit(1)
}
console.log('PASS: the app renders with analytics blocked')
