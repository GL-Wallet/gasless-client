/**
 * Perf budgets, measured like scripts/perf/harness.mjs: Chromium with the CPU throttled
 * 4x, a production-like bundle, frame times from rAF, long tasks and long animation
 * frames (LoAF) from PerformanceObserver. Numbers and how to reproduce them:
 * docs/perf/PERF-BASELINE-2026-12-05.md.
 */
import type { Page } from '@playwright/test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, test } from '@playwright/test'

const INSTRUMENT = readFileSync(path.resolve('scripts/perf/instrument.js'), 'utf8')
/**
 * Budgets. Raise one only with a measured reason in docs/perf/PERF-BASELINE-*.md.
 * Tightened or added here 2026-12-05: LoAF (what a janked frame actually is, with the
 * script that caused it) and the startup JS graph (main alone was 22% of what boots).
 */
const BUDGET = {
  listScrollP95: 20,
  tabSwitchLongTasksOver100: 1,
  /** LoAFs over 100 ms during the tab-switch window: a route change should not block a frame. */
  tabSwitchLoafOver100: 4,
  backButtonResponseMs: 175,
  /**
   * Minified, before gzip: the app's own startup chunk (main-*.js).
   * Measured 386 KB on 2026-12-05. It was 700 KB, i.e. 1.8x today's size, so a
   * duplicate dependency or a lost lazy boundary could have doubled it silently.
   */
  mainChunkKB: 460,
  /**
   * Everything index.html fetches before the app runs (script + modulepreload), minified:
   * main + vendor + whatever the entry graph drags in. main-*.js alone hid 2.2 MB of it.
   * Measured 1695 KB raw / 553 KB gzip on the perf build of 2026-12-05, after TronWeb
   * (872 KB raw / 222 KB gz) left the startup graph. The old 2800/900 were the pre-fix
   * size: they could not fail on the regression they were added for, so they are ratcheted
   * to ~6-8 % above today. Putting TronWeb back, or adding a 500 KB chunk beside main,
   * now fails here.
   */
  startupJsKB: 1800,
  startupJsGzipKB: 600,
  /** Cold start: page load -> PIN pad on screen, CPU 4x, local preview. */
  coldStartPinReadyMs: 2400,
}
/** Back-button taps per measurement: the median is asserted (see the test). */
const TAPS = 3
/**
 * A scroll measurement over less than this is not a measurement: Home fits the
 * 390x844 perf viewport (a 4 px range), which once let the scroll budget pass on
 * 11 frames. The list scroll test fails loudly below it instead of measuring nothing.
 */
const MIN_SCROLL_RANGE_PX = 300
/** A window that recorded fewer frames than this measured nothing. */
const MIN_FRAMES = 30

interface LoafEntry { duration: number, blocking: number, scripts: { source: string, fn: string, forced: number, duration: number }[] }
interface Recorded {
  frames: number[]
  longtasks: number[] | null
  loaf: LoafEntry[] | null
  loafCount: number | null
  loafWorstMs: number | null
  loafBlockingMs: number | null
  loafSupported: boolean
}

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
}

async function setup(page: Page) {
  await page.addInitScript(INSTRUMENT)
  await throttle(page)
  await page.goto('/?scenario=funded&theme=dark&panel=0&reset=1&platform=ios')
  // Fail here, not 60 s later on a missing PIN pad: without PERF_BUILD=1 the build has no
  // dev Telegram env, so the app boots as the plain web landing page (3 tabs, no unlock)
  // and every scenario below would measure the wrong screen. Another session rebuilding
  // dist-perf without the flag is the way this happens.
  const mocked = await page.evaluate(() => (window as unknown as { __GASLESS_TMA_MOCKED__?: boolean }).__GASLESS_TMA_MOCKED__)
  expect(mocked, 'dist-perf was built without PERF_BUILD=1 (Telegram mock off): measuring the web landing page').toBe(true)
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
 * The tab bar renders 4 items inside Telegram and 3 on the plain web (Rewards needs a
 * Telegram user: TabBar.tsx filters it). The perf build is a plain browser, so a
 * hardcoded `.nth(3)` waited 120 s for a tab that does not exist; read the bar instead.
 */
async function tabCount(page: Page) {
  const n = await page.locator('[data-tabbar] [role=listitem]').count()
  report('tab bar items', n, 'tabs')
  expect(n, 'tab bar listitems (fewer than 2 is not a tab bar)').toBeGreaterThanOrEqual(2)
  return n
}

/** LoAF totals for a window; null when the engine has no LoAF (Chromium always has it). */
function reportLoaf(label: string, r: Recorded) {
  expect(r.loafSupported, 'long-animation-frame entries (Chromium 123+)').toBe(true)
  const loafs = r.loaf ?? []
  report(`${label} LoAF`, loafs.length, 'frames > 50 ms')
  report(`${label} worst LoAF`, r.loafWorstMs ?? 0, 'ms')
  report(`${label} LoAF blocking`, r.loafBlockingMs ?? 0, 'ms')
  const worst = [...loafs].sort((a, b) => b.duration - a.duration)[0]
  if (worst?.scripts.length) {
    const s = worst.scripts[0]
    report(`${label} worst LoAF culprit`, `${s.source} ${s.fn} (${s.duration} ms, forced layout ${s.forced} ms)`, '')
  }
}

/**
 * The Activity list scroll. Home stopped overflowing the perf viewport (its #root range
 * is 4 px at 390x844), so the frame budget guards the app's long, row-heavy list. The
 * range assertion fails the test when it measures nothing.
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
  expect(r.frames.length).toBeGreaterThan(MIN_FRAMES)
  const measured = p95(r.frames)
  report('Activity list scroll p95', measured, 'ms')
  // Informational here: a long frame during a fling is reported, not gated (the gate is
  // the tab-switch LoAF budget, which is where the user notices a stall at a tap).
  reportLoaf('List scroll', r)
  expect(measured, 'Activity list scroll p95 frame (ms)').toBeLessThanOrEqual(BUDGET.listScrollP95)
})

test('Tab switches: long tasks over 100 ms within budget', async ({ page }) => {
  await setup(page)
  const tabs = await tabCount(page)
  await page.evaluate(() => window.__perf.start())
  // Every tab in the bar, ending back on the first.
  for (const i of [...Array.from<number>({ length: tabs }).keys()].slice(1).concat(0)) {
    await page.locator('[data-tabbar] [role=listitem]').nth(i).locator('button').first().click()
    await page.waitForTimeout(900)
  }
  const r = await page.evaluate(() => window.__perf.stop()) as Recorded
  // 3-4 tabs x 900 ms is 160+ frames; fewer means the clicks did not land.
  expect(r.frames.length, 'frames recorded during the tab switches').toBeGreaterThan(MIN_FRAMES * 2)
  const over100 = (r.longtasks ?? []).filter(d => d > 100).length
  report('Tab switches', over100, 'long tasks > 100 ms')
  reportLoaf('Tab switches', r)
  const loafOver100 = (r.loaf ?? []).filter(e => e.duration > 100).length
  expect(loafOver100, 'LoAFs > 100 ms during the tab switches').toBeLessThanOrEqual(BUDGET.tabSwitchLoafOver100)
  expect(over100, `long tasks > 100 ms: ${JSON.stringify(r.longtasks)}`).toBeLessThanOrEqual(BUDGET.tabSwitchLongTasksOver100)
})

test('Telegram BackButton responds within budget', async ({ page }) => {
  await setup(page)
  await page.locator('.hl-home .hl-card button').first().click()
  await page.waitForURL(/\/transactions\//)
  await page.waitForTimeout(800)
  /**
   * The median of TAPS taps, not one. A single 175 ms budget on a loaded CI box
   * measures the host as much as the app (measured 186-229 ms on a box at load
   * average 40+ while the baseline run passed). The budget is unchanged and still
   * means "within 175 ms", the measurement is just no longer a coin flip: an
   * occasional slow frame is outvoted, a real regression moves the median.
   */
  const responses: number[] = []
  for (let tap = 0; tap < TAPS; tap++) {
    await page.evaluate(() => window.__perf.navArm(`location.pathname === '/' && !!document.querySelector('.hl-home')`))
    await page.evaluate(() => {
      window.__perf.navTap()
      ;(window as unknown as { Telegram: { WebView: { receiveEvent: (e: string) => void } } }).Telegram.WebView.receiveEvent('back_button_pressed')
    })
    const r = await page.evaluate(() => window.__perf.navResult()) as { response: number | null }
    if (r.response !== null)
      responses.push(r.response)
    // Back to the detail page for the next tap (the back button went Home).
    if (tap < TAPS - 1) {
      await page.locator('.hl-home .hl-card button').first().click()
      await page.waitForURL(/\/transactions\//)
      await page.waitForTimeout(600)
    }
  }
  responses.sort((a, b) => a - b)
  const median = responses[Math.floor(responses.length / 2)]
  report('BackButton tap -> first frame', median ?? 'null', 'ms')
  report('BackButton taps (all, sorted)', responses.join(', ') || 'none', 'ms')
  expect(responses.length, 'taps that produced a response').toBeGreaterThan(0)
  expect(median, 'median tap -> first frame of the response (ms)').toBeLessThanOrEqual(BUDGET.backButtonResponseMs)
})

test('Main JS chunk within budget', () => {
  const dir = path.resolve('dist-perf/assets')
  const main = readdirSync(dir).filter(f => /^main-.*\.js$/.test(f))
  expect(main.length).toBe(1)
  const kb = statSync(path.join(dir, main[0])).size / 1024
  report('main chunk', kb.toFixed(2), 'KB')
  expect(kb, `${main[0]} (KB)`).toBeLessThanOrEqual(BUDGET.mainChunkKB)
})

/**
 * The chunk the app's own code lives in, plus everything index.html makes the browser
 * fetch before the first render (modulepreload + the entry script). The main-chunk gate
 * above only saw 387 KB of a 2567 KB startup graph: vendor (1612 KB) and TronWeb
 * (568 KB) boot with it.
 */
test('Startup JS graph within budget', () => {
  const dist = path.resolve('dist-perf')
  const html = readFileSync(path.join(dist, 'index.html'), 'utf8')
  const refs: string[] = []
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/g)) {
    if (!/modulepreload/.test(tag) && !tag.startsWith('<script'))
      continue
    const m = /(?:src|href)="\/?([^"]+\.js)"/.exec(tag)
    if (m && !refs.includes(m[1]))
      refs.push(m[1])
  }
  expect(refs.length, 'JS files index.html loads before the app runs').toBeGreaterThanOrEqual(2)
  let raw = 0
  let gz = 0
  for (const ref of refs) {
    const buf = readFileSync(path.join(dist, ref))
    raw += buf.length
    gz += gzipSync(buf).length
    report(`startup ${path.basename(ref)}`, (buf.length / 1024).toFixed(0), 'KB')
  }
  report('startup JS', (raw / 1024).toFixed(0), 'KB raw')
  report('startup JS gzip', (gz / 1024).toFixed(0), 'KB gzip')
  expect(raw / 1024, 'startup JS, minified (KB)').toBeLessThanOrEqual(BUDGET.startupJsKB)
  expect(gz / 1024, 'startup JS, gzip (KB)').toBeLessThanOrEqual(BUDGET.startupJsGzipKB)
})

/**
 * The lazy wallet kernel (`src/kernel/tron/lazy.ts`) must stay lazy. `tron-*.js` is
 * 872 KB minified / 222 KB gzip, and it is the one chunk index.html must never
 * preload: it was in the startup graph until 2026-12-05.
 *
 * The byte gates above catch it by weight; this one catches it by name, so the
 * failure says what happened instead of "startup JS grew by 222 KB". It also fails
 * when the `tron` manualChunks group disappears and TronWeb lands back in `vendor`
 * (the name check alone would then pass while the split was gone).
 */
test('TronWeb stays out of the startup graph', () => {
  const dist = path.resolve('dist-perf')
  const html = readFileSync(path.join(dist, 'index.html'), 'utf8')
  const refs = [...html.matchAll(/<(?:script|link)\b[^>]*>/g)]
    .filter(([tag]) => /modulepreload/.test(tag) || tag.startsWith('<script'))
    .map(([tag]) => /(?:src|href)="\/?([^"]+\.js)"/.exec(tag)?.[1])
    .filter((ref): ref is string => !!ref)
  report('startup chunks', refs.length, 'files')
  expect(refs.filter(ref => /(?:^|\/)tron-[^/]*\.js$/.test(ref)), 'index.html preloads: TronWeb must not be one of them').toEqual([])
  const assets = readdirSync(path.join(dist, 'assets'))
  const tron = assets.find(f => /^tron-.*\.js$/.test(f))
  expect(tron, 'tron-*.js still exists as its own chunk (manualChunks: tron)').toBeTruthy()
  // Existence is not content: if the `tron` group survives with a stub while TronWeb
  // moves back into vendor or main, the name check would pass. TronWeb is 870 KB
  // minified, so anything under half of that is not it.
  const tronKb = statSync(path.join(dist, 'assets', tron!)).size / 1024
  report('tron chunk', tronKb.toFixed(0), 'KB')
  expect(tronKb, 'the tron chunk is the real TronWeb bundle (KB)').toBeGreaterThan(500)
})

/**
 * A tab switch fades a snapshot of the page out (`shared/lib/page-stack.ts` mounts
 * `.nav-ghost`, a deep clone of the current screen). That clone contains the glass
 * tray, and a cloned `backdrop-filter` is re-sampled on every frame of the fade on
 * iOS: two blurred trays for 150 ms, which is the "the tray is laggy when I switch
 * tabs" report. The snapshot is opaque with `contain: paint`, so its blur can only
 * smear its own flat background — globals.css now replaces it with the solid tint.
 *
 * This guards the rule directly instead of by frame time: a blurred layer anywhere
 * inside a `.nav-ghost` is the regression.
 */
test('A tab fade never paints a blurred layer inside the snapshot', async ({ page }) => {
  await setup(page)
  const blurredInGhost = () => page.evaluate(() => [...document.querySelectorAll('.nav-ghost, .nav-ghost *')]
    .filter((el) => {
      const style = getComputedStyle(el)
      const filter = style.webkitBackdropFilter || style.backdropFilter
      return !!filter && filter !== 'none'
    })
    .length)
  const tab = (name: string) => page.locator('[data-tabbar] [role=listitem]').filter({ hasText: name }).first()

  let worst = 0
  for (const [from, to] of [['Activity', 'Wallet'], ['Rewards', 'Activity']] as const) {
    await tab(from).click()
    await page.waitForTimeout(700)
    await tab(to).click()
    // Sample across the whole 150 ms fade.
    for (let i = 0; i < 8; i++) {
      worst = Math.max(worst, await blurredInGhost())
      await page.waitForTimeout(20)
    }
    await page.waitForTimeout(600)
  }
  report('max blurred layers inside a snapshot', worst, 'layers')
  expect(worst, 'backdrop-filter layers inside .nav-ghost during a tab fade').toBe(0)
})

/**
 * Cold start: the one number a user feels before anything else. Wall clock from goto to
 * the PIN pad being in the DOM, at CPU 4x (parsing main + vendor + TronWeb is most of it).
 * Stable run to run on this machine (see the baseline doc); p95 frame time is not used
 * here because 33.4 ms is two dropped frames and cannot resolve small changes.
 */
test('Cold start: PIN pad within budget', async ({ page }) => {
  await page.addInitScript(INSTRUMENT)
  await throttle(page)
  const t0 = Date.now()
  await page.goto('/?scenario=funded&theme=dark&panel=0&reset=1&platform=ios')
  const mocked = await page.evaluate(() => (window as unknown as { __GASLESS_TMA_MOCKED__?: boolean }).__GASLESS_TMA_MOCKED__)
  expect(mocked, 'dist-perf was built without PERF_BUILD=1 (Telegram mock off)').toBe(true)
  await page.locator('.grid.grid-cols-3').first().waitFor({ state: 'attached', timeout: 60_000 })
  const pinReady = Date.now() - t0
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]
    return { dcl: Math.round(n?.domContentLoadedEventEnd ?? 0), fcp: fcp ? Math.round(fcp.startTime) : null }
  })
  report('Cold start PIN ready', pinReady, 'ms')
  report('Cold start FCP', nav.fcp ?? 'null', 'ms')
  report('Cold start DOMContentLoaded', nav.dcl, 'ms')
  expect(pinReady, 'goto -> PIN pad attached (ms)').toBeLessThanOrEqual(BUDGET.coldStartPinReadyMs)
})
