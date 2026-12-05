#!/usr/bin/env node
/**
 * Perf harness (docs/perf/BASELINE.md). Drives the mock app through the key
 * interactions and records frame times (rAF), long tasks, React commits, heap and
 * the number of live animations / backdrop-filter layers on screen.
 *
 *   node scripts/perf/harness.mjs --url http://localhost:5712 --engine chromium,webkit --out docs/perf/baseline.json
 *
 * Engines: chromium (CPU throttled 4x through CDP, a mid phone) and webkit (iPhone 14
 * descriptor, unthrottled: Playwright has no CPU throttle for WebKit). Run it against a
 * production-like build (`npm run perf:build && npm run perf:preview`); dev mode is slower.
 * --runs N repeats every scenario and keeps the median run (by p95).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium, devices, webkit } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const INSTRUMENT = readFileSync(path.join(here, 'instrument.js'), 'utf8')
const PIN = '111111'

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const BASE = arg('url', 'http://localhost:5712')
const ENGINES = arg('engine', 'chromium,webkit').split(',')
const OUT = arg('out')
const RUNS = Number(arg('runs', '1'))
const ONLY = arg('only')?.split(',')
const THROTTLE = Number(arg('throttle', '4'))
const THEME = arg('theme', 'dark')

export function stats(frames) {
  if (!frames.length)
    return { frames: 0 }
  const s = [...frames].sort((a, b) => a - b)
  const q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))]
  const r = v => Math.round(v * 10) / 10
  return {
    frames: frames.length,
    p50: r(q(0.5)),
    p95: r(q(0.95)),
    p99: r(q(0.99)),
    max: r(s.at(-1)),
    over16: r(frames.filter(f => f > 16.7 * 1.2).length / frames.length * 100),
    over33: r(frames.filter(f => f > 33.4).length / frames.length * 100),
    /** Frames over 50 ms: the cross-engine long-task proxy (WebKit has no longtask entries). */
    long50: frames.filter(f => f > 50).length,
    fps: r(1000 / (frames.reduce((a, b) => a + b, 0) / frames.length)),
  }
}

const TRACE_CATEGORIES = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame']

/** Chromium only: main-thread style/layout/paint and raster-thread time, and compositor frames. */
function traceStats(buffer) {
  const { traceEvents } = JSON.parse(buffer.toString())
  const sum = {}
  const count = {}
  for (const e of traceEvents) {
    if (e.ph === 'X' && typeof e.dur === 'number')
      sum[e.name] = (sum[e.name] ?? 0) + e.dur / 1000
    count[e.name] = (count[e.name] ?? 0) + 1
  }
  const r = v => Math.round((v ?? 0) * 10) / 10
  return {
    styleMs: r((sum.UpdateLayoutTree ?? 0) + (sum.RecalculateStyles ?? 0)),
    layoutMs: r(sum.Layout),
    paintMs: r(sum.Paint),
    rasterMs: r(sum.RasterTask),
    compositeMs: r((sum.Layerize ?? 0) + (sum.UpdateLayer ?? 0) + (sum.CompositeLayers ?? 0) + (sum['PaintArtifactCompositor::Update'] ?? 0)),
    drawFrames: count.DrawFrame ?? 0,
    droppedFrames: count.DroppedFrame ?? 0,
  }
}

async function record(page, fn) {
  const browser = page.context().browser()
  const tracing = page.__cdp && process.env.PERF_TRACE !== '0'
  if (tracing)
    await browser.startTracing(page, { categories: TRACE_CATEGORIES })
  await page.evaluate(() => window.__perf.start())
  await fn()
  const raw = await page.evaluate(() => window.__perf.stop())
  const trace = tracing ? traceStats(await browser.stopTracing()) : {}
  const snap = await page.evaluate(() => window.__perf.snapshot())
  const lt = raw.longtasks
  return {
    ...stats(raw.frames),
    longtasks: lt ? lt.length : null,
    longtasks100: lt ? lt.filter(d => d > 100).length : null,
    longtaskMax: lt && lt.length ? Math.max(...lt) : (lt ? 0 : null),
    commits: raw.commits,
    rendered: raw.rendered,
    topRendered: raw.topRendered,
    ...trace,
    ...snap,
  }
}

const pause = (page, ms) => page.waitForTimeout(ms)

async function unlock(page) {
  const pad = page.locator('.grid.grid-cols-3').first()
  await pad.waitFor({ state: 'attached', timeout: 60_000 })
  for (const d of PIN)
    await pad.getByRole('button', { name: d, exact: true }).click()
  await page.locator('[data-tabbar]').waitFor({ state: 'visible', timeout: 30_000 })
}

/** In-page scroll driven per frame: the same work as a finger fling, deterministic. */
async function scrollMain(page, { passes = 2, pxPerFrame = 28, selector } = {}) {
  await page.evaluate(async ({ passes, pxPerFrame, selector }) => {
    const pick = () => {
      if (selector)
        return document.querySelector(selector)
      let best = document.scrollingElement
      let range = best.scrollHeight - best.clientHeight
      for (const el of document.querySelectorAll('div,main,section')) {
        const s = getComputedStyle(el)
        if (/auto|scroll/.test(s.overflowY) && el.scrollHeight - el.clientHeight > range) {
          best = el
          range = el.scrollHeight - el.clientHeight
        }
      }
      return best
    }
    const el = pick()
    const frame = () => new Promise(r => requestAnimationFrame(r))
    for (let p = 0; p < passes; p++) {
      for (const dir of [1, -1]) {
        let guard = 0
        while (guard++ < 400) {
          const before = el.scrollTop
          el.scrollTop = before + dir * pxPerFrame
          await frame()
          if (Math.abs(el.scrollTop - before) < 1)
            break
        }
      }
    }
  }, { passes, pxPerFrame, selector })
}

async function scrollToEnd(page) {
  return page.evaluate(async () => {
    let best = document.scrollingElement
    let range = best.scrollHeight - best.clientHeight
    for (const el of document.querySelectorAll('div,main,section')) {
      const s = getComputedStyle(el)
      if (/auto|scroll/.test(s.overflowY) && el.scrollHeight - el.clientHeight > range) {
        best = el
        range = el.scrollHeight - el.clientHeight
      }
    }
    const frame = () => new Promise(r => requestAnimationFrame(r))
    let guard = 0
    while (guard++ < 300) {
      const before = best.scrollTop
      best.scrollTop = before + 32
      await frame()
      if (Math.abs(best.scrollTop - before) < 1)
        break
    }
    return best.scrollHeight
  })
}

async function tab(page, index) {
  await page.locator('[data-tabbar] [role=listitem]').nth(index).locator('button,a').first().click()
}

async function addSecondWallet(page) {
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))
    if (!key)
      return
    const store = JSON.parse(localStorage.getItem(key))
    if (store.addresses.length < 2) {
      const contact = window.__GASLESS_MOCK__?.addresses?.contacts?.[0]
      store.addresses.push({ ...store.addresses[0], name: 'Savings', address: contact ?? store.addresses[0].address })
      localStorage.setItem(key, JSON.stringify(store))
    }
  })
}

async function goHome(page) {
  await page.evaluate(() => {
    if (location.pathname !== '/') {
      history.pushState({}, '', '/')
      dispatchEvent(new PopStateEvent('popstate'))
    }
  })
  await page.locator('.hl-home').waitFor({ timeout: 10_000 })
  await page.evaluate(() => (document.getElementById('root') ?? document.scrollingElement).scrollTo(0, 0))
  await pause(page, 900)
}

/** One navigation: arm, act (a click, or a non-click tap marked with navTap), collect. */
async function nav(page, predicate, act) {
  await page.evaluate(p => window.__perf.navArm(p), predicate)
  await act()
  return page.evaluate(() => window.__perf.navResult())
}

function tgBack(page) {
  return page.evaluate(() => {
    window.__perf.navTap()
    window.Telegram.WebView.receiveEvent('back_button_pressed')
  })
}

/** Navigation latency (owner: "lags when I click the native back button"). */
async function navScenarios(page) {
  const out = {}
  const add = (k, r) => {
    if (process.env.PERF_DEBUG)
      console.log(k, JSON.stringify(r))
    ;(out[k] ??= []).push(r)
  }
  for (let rep = 0; rep < 3; rep++) {
    await goHome(page)
    // Tabs: Wallet -> Activity -> Rewards -> More -> Wallet.
    for (const [i, path] of [[1, '/activity'], [2, '/referral'], [3, '/app-settings'], [0, '/']]) {
      // Response: the tapped tab is highlighted (the route follows); end: the page settled.
      add('tab', await nav(page, `!!document.querySelectorAll('[data-tabbar] [role=listitem]')[${i}]?.querySelector('[aria-current=page]')`, () => tab(page, i)))
      await page.waitForURL(u => new URL(u).pathname === path)
      await pause(page, 500)
    }
    await goHome(page)
    add('send-hub', await nav(page, `!!document.querySelector('.ds-floating-sheet[data-state=open]')`, () => page.locator('.hl-home').getByRole('button', { name: /^Send$/ }).first().click()))
    await page.keyboard.press('Escape')
    await pause(page, 700)
    add('receive-hub', await nav(page, `!!document.querySelector('.ds-floating-sheet[data-state=open]')`, () => page.locator('.hl-home').getByRole('button', { name: /^Receive$/ }).first().click()))
    await page.keyboard.press('Escape')
    await pause(page, 700)
    add('asset-open', await nav(page, `location.pathname.startsWith('/transactions/')`, () => page.locator('.hl-home .hl-card button').first().click()))
    await pause(page, 600)
    add('back-button', await nav(page, `location.pathname === '/' && !!document.querySelector('.hl-home')`, () => tgBack(page)))
    await pause(page, 600)
    add('tx-detail', await nav(page, `!!document.querySelector('.ds-floating-sheet[data-state=open]')`, () => page.locator('.hl-recent button.hl-row-56').first().click()))
    await page.keyboard.press('Escape')
    await pause(page, 700)
    // Back from a flow screen (Send amount) with the Telegram BackButton.
    await page.locator('.hl-home').getByRole('button', { name: /^Send$/ }).first().click()
    await page.locator('.ds-floating-sheet[data-state=open]').waitFor()
    await pause(page, 500)
    await page.locator('.ds-floating-sheet').getByRole('button').filter({ hasText: /TRON address/ }).first().click()
    await page.waitForURL(/wallet-transfer/)
    await pause(page, 900)
    add('back-from-send', await nav(page, `location.pathname === '/' && !!document.querySelector('.hl-home')`, () => tgBack(page)))
  }
  const med = (list, key) => {
    const v = list.map(r => r[key]).filter(x => x !== null && x !== undefined).sort((a, b) => a - b)
    return v.length ? v[Math.floor(v.length / 2)] : null
  }
  const summary = {}
  for (const [k, list] of Object.entries(out))
    summary[k] = { response: med(list, 'response'), end: med(list, 'end'), dropped: med(list, 'dropped'), maxFrame: med(list, 'maxFrame'), viewTransition: list.some(r => r.viewTransition), vtCapture: med(list, 'vtCapture'), samples: list.length }
  return summary
}

const SCENARIOS = {
  'cold-start': async function (page) {
    const t0 = Date.now()
    await page.goto(`${BASE}/?scenario=funded&theme=${THEME}&panel=0&reset=1&platform=ios`)
    await page.locator('.grid.grid-cols-3').first().waitFor({ state: 'attached', timeout: 60_000 })
    const pinReady = Date.now() - t0
    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0]
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]
      return { domContentLoaded: Math.round(n?.domContentLoadedEventEnd ?? 0), fcp: fcp ? Math.round(fcp.startTime) : null }
    })
    const r = await record(page, async () => {
      const t1 = Date.now()
      await unlock(page)
      // Home settles: entry animations, first queries.
      await pause(page, 1500)
      nav.unlockToHome = Date.now() - t1
    })
    return { ...r, pinReadyMs: pinReady, ...nav }
  },
  'home-scroll': async function (page) {
    await pause(page, 1500)
    return record(page, () => scrollMain(page, { passes: 3 }))
  },
  'promo-swipe': async function (page) {
    await page.locator('.hl-carousel').scrollIntoViewIfNeeded()
    await pause(page, 600)
    return record(page, async () => {
      for (let i = 0; i < 4; i++) {
        await page.evaluate(async (dir) => {
          const el = document.querySelector('.hl-carousel')
          const frame = () => new Promise(r => requestAnimationFrame(r))
          // A finger drag: 18 frames of ~20 px, then snap settles.
          for (let f = 0; f < 18; f++) {
            el.scrollLeft += dir * 20
            await frame()
          }
        }, i % 2 === 0 ? 1 : -1)
        await pause(page, 700)
      }
    })
  },
  'tabs': async function (page) {
    await page.evaluate(() => document.querySelector('.hl-carousel')?.closest('[class*=overflow]')?.scrollTo?.(0, 0))
    await pause(page, 500)
    return record(page, async () => {
      for (const i of [1, 2, 3, 0]) {
        await tab(page, i)
        await pause(page, 900)
      }
    })
  },
  'send-sheet': async function (page) {
    await pause(page, 500)
    return record(page, async () => {
      for (let k = 0; k < 2; k++) {
        await page.locator('.hl-home').getByRole('button', { name: /^Send$/ }).first().click()
        await page.locator('.ds-floating-sheet[data-state=open]').waitFor({ timeout: 5000 })
        await pause(page, 800)
        await page.keyboard.press('Escape')
        await page.locator('.ds-floating-sheet').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
        await pause(page, 600)
      }
    })
  },
  'wallets-sheet': async function (page) {
    await addSecondWallet(page)
    await page.reload()
    await unlock(page)
    await pause(page, 1500)
    const trigger = page.locator('[aria-haspopup=dialog]').first()
    return record(page, async () => {
      for (let k = 0; k < 2; k++) {
        await trigger.click()
        await page.locator('[data-testid=wallet-switcher]').waitFor({ timeout: 5000 })
        await pause(page, 800)
        await page.keyboard.press('Escape')
        await page.locator('[data-testid=wallet-switcher]').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
        await pause(page, 600)
      }
    })
  },
  'keypad': async function (page) {
    await page.evaluate(() => {
      history.pushState({}, '', '/wallet-transfer/USDT')
      dispatchEvent(new PopStateEvent('popstate'))
    })
    const pad = page.getByRole('group', { name: 'Amount keypad' })
    await pad.waitFor({ timeout: 15_000 })
    await pause(page, 1200)
    return record(page, async () => {
      for (const d of '12345678') {
        await pad.getByRole('button', { name: d, exact: true }).click()
        await pause(page, 140)
      }
      await pause(page, 500)
    })
  },
  'nav': async function (page) {
    return navScenarios(page)
  },
  'activity-scroll': async function (page) {
    await page.evaluate(() => {
      history.pushState({}, '', '/activity')
      dispatchEvent(new PopStateEvent('popstate'))
    })
    await pause(page, 1500)
    return record(page, async () => {
      for (let i = 0; i < 3; i++) {
        await scrollToEnd(page)
        await pause(page, 900)
      }
      await scrollMain(page, { passes: 1, pxPerFrame: 40 })
    })
  },
}

async function newPage(browser, engine) {
  const ctx = engine === 'webkit'
    ? await browser.newContext({ ...devices['iPhone 14'], colorScheme: THEME })
    : await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: false, hasTouch: false, colorScheme: THEME })
  await ctx.addInitScript(INSTRUMENT)
  const page = await ctx.newPage()
  page.on('pageerror', e => console.warn(`[${engine}] pageerror`, e.message))
  if (engine === 'chromium' && THROTTLE > 1) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
    page.__cdp = cdp
  }
  return { ctx, page }
}

async function runEngine(engine) {
  const results = {}
  const names = Object.keys(SCENARIOS).filter(n => !ONLY || ONLY.includes(n) || n === 'cold-start')
  for (let run = 0; run < RUNS; run++) {
    // A fresh browser per run: long traced sessions can crash a renderer.
    const browser = await (engine === 'webkit' ? webkit : chromium).launch()
    const { ctx, page } = await newPage(browser, engine)
    for (const name of names) {
      try {
        const r = await SCENARIOS[name](page)
        if (page.__cdp && name !== 'nav') {
          const h = await page.__cdp.send('Runtime.getHeapUsage').catch(() => null)
          if (h)
            r.heapMB = Math.round(h.usedSize / 1048576 * 10) / 10
        }
        ;(results[name] ??= []).push(r)
        if (name === 'nav') {
          for (const [k, v] of Object.entries(r))
            console.log(`[${engine}] nav ${k}: response ${v.response} ms, end ${v.end} ms, dropped ${v.dropped}, max ${v.maxFrame}${v.viewTransition ? `, VT capture ${v.vtCapture}` : ''}`)
        }
        else {
          console.log(`[${engine}] ${name}: p95 ${r.p95} ms, >16.7 ${r.over16}%, >33 ${r.over33}%, long ${r.longtasks ?? '-'}, commits ${r.commits}/${r.rendered}, blur ${r.blurVisible}, anim ${r.animationsVisible}${r.rasterMs !== undefined ? `, paint ${r.paintMs} raster ${r.rasterMs} style ${r.styleMs} layout ${r.layoutMs}` : ''}`)
        }
        // Back to Home for the next scenario.
        if (!['cold-start', 'home-scroll', 'promo-swipe', 'send-sheet', 'wallets-sheet', 'nav'].includes(name)) {
          await page.evaluate(() => {
            history.pushState({}, '', '/')
            dispatchEvent(new PopStateEvent('popstate'))
          })
          await page.locator('.hl-home').waitFor({ timeout: 10_000 }).catch(() => {})
          await pause(page, 800)
        }
      }
      catch (error) {
        await page.screenshot({ path: `/tmp/perf-fail-${engine}-${name}.png` }).catch(() => {})
        console.warn(`[${engine}] ${name} failed: ${error.message.split('\n').slice(0, 4).join(' | ')}`)
      }
    }
    await ctx.close()
    await browser.close()
  }
  // Median run by p95.
  const out = {}
  for (const [name, runs] of Object.entries(results)) {
    const sorted = name === 'nav' ? runs : [...runs].sort((a, b) => (a.p95 ?? 0) - (b.p95 ?? 0))
    out[name] = sorted[Math.floor(sorted.length / 2)]
  }
  return out
}

const report = { url: BASE, date: new Date().toISOString(), throttle: THROTTLE, runs: RUNS, theme: THEME, engines: {} }
for (const engine of ENGINES)
  report.engines[engine] = await runEngine(engine)

if (OUT) {
  mkdirSync(path.dirname(OUT), { recursive: true })
  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`wrote ${OUT}`)
}
