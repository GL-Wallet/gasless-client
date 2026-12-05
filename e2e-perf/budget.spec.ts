/**
 * Perf budgets (docs/perf/BASELINE.md), measured like scripts/perf/harness.mjs:
 * Chromium with the CPU throttled 4x, a production-like bundle, frame times from rAF
 * and long tasks from PerformanceObserver.
 */
import type { Page } from '@playwright/test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

const INSTRUMENT = readFileSync(path.resolve('scripts/perf/instrument.js'), 'utf8')
/** Budgets. Raise one only with a measured reason in docs/perf/BASELINE.md. */
const BUDGET = {
  listScrollP95: 20,
  tabSwitchLongTasksOver100: 1,
  backButtonResponseMs: 175,
  /** Minified, before gzip: the app's own startup chunk (main-*.js). */
  mainChunkKB: 700,
}
/**
 * A scroll measurement over less than this is not a measurement: Home fits the
 * 390x844 perf viewport (a 4 px range), which once let the scroll budget pass on
 * 11 frames. The list scroll test fails loudly below it instead of measuring nothing.
 */
const MIN_SCROLL_RANGE_PX = 300

interface Recorded { frames: number[], longtasks: number[] | null }

async function setup(page: Page) {
  await page.addInitScript(INSTRUMENT)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto('/?scenario=funded&theme=dark&panel=0&reset=1&platform=ios')
  const pad = page.locator('.grid.grid-cols-3').first()
  await pad.waitFor({ state: 'attached', timeout: 60_000 })
  for (const d of '111111')
    await pad.getByRole('button', { name: d, exact: true }).click()
  await page.locator('[data-tabbar]').waitFor()
  await page.waitForTimeout(1500)
}

function p95(frames: number[]) {
  const s = [...frames].sort((a, b) => a - b)
  return s[Math.floor(0.95 * s.length)]
}

/** Keeps the measured value in the run log: a green budget should still report its number. */
function report(name: string, value: number | string, unit: string) {
  const text = `${name}: ${value} ${unit}`
  // eslint-disable-next-line no-console -- the number is the point of the run
  console.log(`  measured -> ${text}`)
  test.info().annotations.push({ type: name, description: text })
}

/**
 * The Activity list scroll (docs/perf/BASELINE.md). Home stopped overflowing the
 * perf viewport (its #root range is 4 px at 390x844, 108 px at 360x740), so the
 * frame budget guards the app's long, row-heavy list instead of an unscrollable
 * Home. The range assertion below fails the test when it measures nothing.
 */
test('List scroll (Activity): p95 frame within budget', async ({ page }) => {
  await setup(page)
  // Activity is a lazy route: the list only exists once its chunk has rendered.
  await page.locator('[data-tabbar] [role=listitem]').nth(1).locator('button').first().click()
  await page.locator('[data-testid="activity-list"]').waitFor()
  await page.waitForTimeout(800)
  const range = await page.evaluate(() => {
    const el = document.getElementById('root')!
    return el.scrollHeight - el.clientHeight
  })
  report('Activity list scroll range', range, 'px')
  expect(range, '#root scrollable range on the Activity list (px)').toBeGreaterThanOrEqual(MIN_SCROLL_RANGE_PX)
  await page.evaluate(() => window.__perf.start())
  await page.evaluate(async () => {
    const el = document.getElementById('root')!
    const frame = () => new Promise(r => requestAnimationFrame(r))
    for (let pass = 0; pass < 3; pass++) {
      for (const dir of [1, -1]) {
        for (let i = 0; i < 400; i++) {
          const before = el.scrollTop
          el.scrollTop = before + dir * 28
          await frame()
          if (Math.abs(el.scrollTop - before) < 1)
            break
        }
      }
    }
  })
  const r = await page.evaluate(() => window.__perf.stop()) as Recorded
  expect(r.frames.length).toBeGreaterThan(30)
  const measured = p95(r.frames)
  report('Activity list scroll p95', measured, 'ms')
  expect(measured, 'Activity list scroll p95 frame (ms)').toBeLessThanOrEqual(BUDGET.listScrollP95)
})

test('Tab switches: long tasks over 100 ms within budget', async ({ page }) => {
  await setup(page)
  await page.evaluate(() => window.__perf.start())
  for (const i of [1, 2, 3, 0]) {
    await page.locator('[data-tabbar] [role=listitem]').nth(i).locator('button').first().click()
    await page.waitForTimeout(900)
  }
  const r = await page.evaluate(() => window.__perf.stop()) as Recorded
  const over100 = (r.longtasks ?? []).filter(d => d > 100).length
  report('Tab switches', over100, 'long tasks > 100 ms')
  expect(over100, `long tasks > 100 ms: ${JSON.stringify(r.longtasks)}`).toBeLessThanOrEqual(BUDGET.tabSwitchLongTasksOver100)
})

test('Telegram BackButton responds within budget', async ({ page }) => {
  await setup(page)
  await page.locator('.hl-home .hl-card button').first().click()
  await page.waitForURL(/\/transactions\//)
  await page.waitForTimeout(800)
  await page.evaluate(() => window.__perf.navArm(`location.pathname === '/' && !!document.querySelector('.hl-home')`))
  await page.evaluate(() => {
    window.__perf.navTap()
    ;(window as unknown as { Telegram: { WebView: { receiveEvent: (e: string) => void } } }).Telegram.WebView.receiveEvent('back_button_pressed')
  })
  const r = await page.evaluate(() => window.__perf.navResult()) as { response: number | null }
  report('BackButton tap -> first frame', r.response ?? 'null', 'ms')
  expect(r.response, 'BackButton tap -> first frame of the response (ms)').not.toBeNull()
  expect(r.response!).toBeLessThanOrEqual(BUDGET.backButtonResponseMs)
})

test('Main JS chunk within budget', () => {
  const dir = path.resolve('dist-perf/assets')
  const main = readdirSync(dir).filter(f => /^main-.*\.js$/.test(f))
  expect(main.length).toBe(1)
  const kb = statSync(path.join(dir, main[0])).size / 1024
  report('main chunk', kb.toFixed(2), 'KB')
  expect(kb, `${main[0]} (KB)`).toBeLessThanOrEqual(BUDGET.mainChunkKB)
})
