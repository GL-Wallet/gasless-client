/**
 * Captures real Gasless screens (mock mode, dark theme) for the bot welcome images.
 * Adapted from the promo capture script (scripts/promo/capture.mjs on the promo branch).
 * Usage: node docs/marketing/bot/src/capture.mjs <lang en|ru|uk> [dpr=2]
 * Needs `npm run dev:mock -- --port 5731 --strictPort` running (BASE overrides the URL).
 * Writes docs/marketing/bot/src/captures/<lang>/<screen>.png. Mock data only.
 */
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const [LANG = 'en', DPR = '2'] = process.argv.slice(2)
const BASE = process.env.BASE || 'http://localhost:5731'
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'captures', LANG)
mkdirSync(OUT, { recursive: true })

const LOCALE = { en: 'en-US', ru: 'ru-RU', uk: 'uk-UA' }[LANG]
const HIDE_CSS = '#gasless-dev-panel{display:none!important} [data-tma-mock]{display:none!important}'

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(DPR), colorScheme: 'dark', locale: LOCALE })
await ctx.addInitScript((css) => {
  localStorage.setItem('flag.socialPayments', '1')
  const add = () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s) }
  if (document.head) add(); else document.addEventListener('DOMContentLoaded', add)
}, HIDE_CSS)
const page = await ctx.newPage()
await page.goto(`${BASE}/?scenario=funded&theme=dark&lang=${LANG}&platform=ios&panel=0&reset=1&latency=fixed`)
await page.waitForFunction(() => !!window.__GASLESS_MOCK__)

const pad = page.locator('.grid.grid-cols-3').first()
await pad.waitFor({ state: 'attached' })
for (const d of '111111') await pad.getByRole('button', { name: d, exact: true }).click()
await page.locator('[data-tabbar]').waitFor()
await page.waitForTimeout(1800)

const go = p => page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')) }, p)
async function snap(name, wait = 1000) {
  await page.waitForTimeout(wait)
  await page.evaluate(() => document.activeElement?.blur?.())
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('ok', LANG, name)
}
async function step(name, fn) {
  try { await fn() }
  catch (e) { console.log('FAIL', LANG, name, e.message.split('\n')[0]) }
}

await step('home', async () => { await go('/'); await snap('home', 1800) })
await step('send', async () => {
  await go('/wallet-transfer/USDT')
  await page.getByTestId('amount-chips').locator('[data-amount-chip="50"]').click()
  await snap('send')
})
await step('exchange', async () => {
  await go('/wallet-exchange')
  await page.getByTestId('amount-chips').locator('[data-amount-chip="50"]').click()
  await snap('exchange')
})
await step('receive', async () => { await go('/receive?source=home&method=wallet'); await snap('receive', 1800) })

await browser.close()
