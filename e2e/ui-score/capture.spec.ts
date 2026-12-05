/**
 * `npm run ui:score` capture step (spec 017, docs/design/system/UI-SCORE.md "Automatic deductions").
 * For every screen in screens.ts and every variant (theme × platform × viewport) it saves a
 * PNG and a JSON with the measured problems. scripts/ui-score.mjs builds the manifest.
 */
import type { Page } from '@playwright/test'
import type { ScreenSpec } from './screens'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import AxeBuilder from '@axe-core/playwright'
import { test } from '@playwright/test'
import { SCREENS } from './screens'

const OUT = process.env.UI_SCORE_OUT || path.resolve('test-results/ui-score/latest')
const ONLY = (process.env.UI_SCORE_SCREENS ?? '').split(',').map(s => s.trim()).filter(Boolean)
const QUICK = process.env.UI_SCORE_VARIANTS === 'quick'
/** CLS is measured over this window once the screen is open. */
const CLS_WINDOW_MS = 1500

interface Variant { id: string, theme: 'light' | 'dark', platform: 'ios' | 'android', width: number, height: number }
const VIEWPORTS = QUICK ? [[390, 844]] : [[390, 844], [360, 740]]
const VARIANTS: Variant[] = (['light', 'dark'] as const).flatMap(theme =>
  (QUICK ? (['ios'] as const) : (['ios', 'android'] as const)).flatMap(platform =>
    VIEWPORTS.map(([width, height]) => ({ id: `${theme}-${platform}-${width}`, theme, platform, width, height }))))

const NOT_APP = '[data-tma-mock], #gasless-dev-panel, #gasless-dev-overlay'

async function measure(page: Page) {
  return page.evaluate(({ notApp }) => {
    const inApp = (el: Element) => !el.closest(notApp)
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      // Visually hidden (1×1 native selects) and aria-hidden/inert content behind a modal do not count.
      return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0
        && !el.closest('[aria-hidden="true"], [inert]')
    }
    const describe = (el: Element) => {
      // innerText on purpose: rendered text only, not hidden nodes.
      // eslint-disable-next-line unicorn/prefer-dom-node-text-content
      const label = (el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40)
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${label ? ` "${label}"` : ''}`
    }
    const root = document.getElementById('root')
    const doc = document.scrollingElement ?? document.documentElement
    const horizontalOverflow = doc.scrollWidth > doc.clientWidth + 1

    const clipped = Array.from(document.querySelectorAll('#root *'))
      .filter(el => inApp(el) && visible(el))
      .filter(el => Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()))
      .filter((el) => {
        const cs = getComputedStyle(el)
        const clips = ['hidden', 'clip'].includes(cs.overflowX) || cs.textOverflow === 'ellipsis'
        return clips && el.scrollWidth > el.clientWidth + 1
      })
      .slice(0, 10)
      .map(el => ({ element: describe(el), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }))

    const interactive = 'button, a[href], [role=button], [role=tab], [role=link], [role=switch], [role=checkbox], [role=menuitem], input:not([type=hidden]):not([data-input-otp]), select, textarea'
    const smallTargets = Array.from(document.querySelectorAll(interactive))
      .filter(el => inApp(el) && visible(el))
      .map((el) => {
        const r = el.getBoundingClientRect()
        return { element: describe(el), width: Math.round(r.width), height: Math.round(r.height), min: Math.round(Math.min(r.width, r.height)) }
      })
      .filter(t => t.min < 44)
      .slice(0, 20)

    return {
      // eslint-disable-next-line unicorn/prefer-dom-node-text-content
      whiteScreen: !root || !root.innerText.trim() || !!document.getElementById('gasless-dev-overlay'),
      horizontalOverflow,
      clipped,
      smallTargets,
      cls: (window as unknown as { __uiScoreCls: number }).__uiScoreCls ?? 0,
    }
  }, { notApp: NOT_APP })
}

function deductions(m: Awaited<ReturnType<typeof measure>> & { consoleErrors: string[], contrast: unknown[], flowError?: string }) {
  const out: Array<{ rule: string, points: number, detail: string }> = []
  if (m.whiteScreen || m.flowError)
    out.push({ rule: 'white-screen-or-crash', points: -20, detail: m.flowError ?? 'root empty or dev overlay shown' })
  if (m.horizontalOverflow || m.clipped.length)
    out.push({ rule: 'overflow-or-clipped-text', points: -10, detail: [m.horizontalOverflow ? 'page scrolls horizontally' : '', ...m.clipped.map(c => c.element)].filter(Boolean).join('; ') })
  const under40 = m.smallTargets.filter(t => t.min < 40)
  if (under40.length)
    out.push({ rule: 'tap-target-under-40', points: -10, detail: under40.map(t => `${t.element} ${t.width}×${t.height}`).join('; ') })
  else if (m.smallTargets.length)
    out.push({ rule: 'tap-target-under-44', points: -5, detail: m.smallTargets.map(t => `${t.element} ${t.width}×${t.height}`).join('; ') })
  if (m.contrast.length)
    out.push({ rule: 'text-contrast-under-4.5', points: -10, detail: `${m.contrast.length} element(s), see contrast[]` })
  if (m.consoleErrors.length)
    out.push({ rule: 'console-error', points: -15, detail: m.consoleErrors.slice(0, 3).join(' | ') })
  if (m.cls > 0.1)
    out.push({ rule: 'layout-shift-over-0.1', points: -5, detail: `CLS ${m.cls.toFixed(3)} within ${CLS_WINDOW_MS} ms after open` })
  return out
}

function runScreen(screen: ScreenSpec, variant: Variant) {
  test(`${screen.id} ${variant.id}`, async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error')
        consoleErrors.push(msg.text().slice(0, 300))
    })
    page.on('pageerror', error => consoleErrors.push(`pageerror: ${error.message.slice(0, 300)}`))
    await page.addInitScript(() => {
      const w = window as unknown as { __uiScoreCls: number }
      w.__uiScoreCls = 0
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<PerformanceEntry & { value: number, hadRecentInput: boolean }>) {
            if (!entry.hadRecentInput)
              w.__uiScoreCls += entry.value
          }
        }).observe({ type: 'layout-shift', buffered: true })
      }
      catch {} // Firefox/WebKit: no layout-shift entries
    })

    const params = new URLSearchParams({ scenario: screen.scenario, theme: variant.theme, platform: variant.platform, panel: '0', reset: '1', latency: 'fixed' })
    if (screen.lang)
      params.set('lang', screen.lang)
    let flowError: string | undefined
    try {
      await page.goto(`/?${params.toString()}`)
      await screen.open(page)
      await page.evaluate(() => {
        (window as unknown as { __uiScoreCls: number }).__uiScoreCls = 0
      })
      await page.waitForTimeout(CLS_WINDOW_MS)
    }
    catch (error) {
      flowError = `open() failed: ${String((error as Error).message).split('\n')[0].slice(0, 300)}`
    }

    const dir = path.join(OUT, screen.id)
    mkdirSync(dir, { recursive: true })
    const png = path.join(dir, `${variant.id}.png`)
    await page.screenshot({ path: png })

    const measured = await measure(page)
    const axe = await new AxeBuilder({ page }).withRules(['color-contrast']).exclude(NOT_APP).analyze()
    const contrast = axe.violations.flatMap(v => v.nodes.map(n => ({ target: n.target.join(' '), summary: n.failureSummary?.split('\n').slice(1).join(' ').slice(0, 200) }))).slice(0, 20)
    const expected = (screen.expectedConsoleErrors ?? []).map(src => new RegExp(src))
    const unexpected = consoleErrors.filter(text => !expected.some(re => re.test(text)))
    const result = { ...measured, consoleErrors: unexpected, expectedConsoleErrors: consoleErrors.length - unexpected.length, contrast, flowError }
    const deducted = deductions(result)
    writeFileSync(path.join(dir, `${variant.id}.json`), JSON.stringify({
      id: screen.id,
      screen: screen.screen,
      state: screen.state,
      scenario: screen.scenario,
      lang: screen.lang ?? 'en',
      references: screen.references ?? [],
      variant,
      png,
      url: page.url(),
      measured: result,
      deductions: deducted,
      autoPoints: deducted.reduce((sum, d) => sum + d.points, 0),
      failed: !!(result.whiteScreen || flowError),
    }, null, 2))
  })
}

for (const variant of VARIANTS) {
  test.describe(variant.id, () => {
    test.use({ viewport: { width: variant.width, height: variant.height }, colorScheme: variant.theme })
    for (const screen of SCREENS.filter(s => !ONLY.length || ONLY.includes(s.id) || ONLY.includes(s.screen)))
      runScreen(screen, variant)
  })
}
