/**
 * Keep-list guard M12b (docs/design/KEEP-LIST.md): pages open without the content
 * jumping (owner, iPhone 2026-12-04: "the content jumps a little when I open Settings",
 * "the header blinks on the token page"). With a realistic API (300-800 ms), every
 * visible element of the page keeps its place, relative to the page, from its first
 * frame until 1 s after the tap:
 * - outside the stack slide: it never moves more than 0.5 px;
 * - during the slide: never more than 2 px (sub-pixel sampling of the moving layer),
 *   which still catches a section rising 8-10 pt on top of the slide.
 * The once-per-session first stagger of history rows (M5) is outside this guard:
 * Activity is measured on its second visit.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from '../helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'frame sampling: Chromium')
test.use({ contextOptions: { reducedMotion: 'no-preference' } })

async function slowApi(page: Page) {
  await page.addInitScript(() => {
    const send = XMLHttpRequest.prototype.send
    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, ...args: Parameters<XMLHttpRequest['send']>) {
      setTimeout(() => send.apply(this, args), 200 + Math.random() * 300)
    }
  })
}

/** Starts sampling; `open` performs the tap. Returns the worst excursion per element. */
async function measureOpen(page: Page, open: () => Promise<void>) {
  await page.evaluate(() => {
    interface Track { min: { x: number, y: number }, max: { x: number, y: number }, still: { minX: number, maxX: number, minY: number, maxY: number } | null }
    const w = window as unknown as { __tracks: Map<Element, Track>, __labels: Map<Element, string> }
    w.__tracks = new Map()
    w.__labels = new Map()
    const t0 = performance.now()
    const tick = () => {
      const root = document.getElementById('root')!
      const moving = !!document.querySelector('#stage.nav-stage--moving, .nav-ghost') || !!document.documentElement.dataset.nav
      const rr = root.getBoundingClientRect()
      for (const el of root.querySelectorAll('h1, h2, h3, h5, h6, p, img, button, a, input, section, header')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height || r.bottom < rr.top || r.top - rr.top > window.innerHeight)
          continue
        const x = r.left - rr.left
        const y = r.top - rr.top + root.scrollTop
        let tr = w.__tracks.get(el)
        if (!tr) {
          tr = { min: { x, y }, max: { x, y }, still: null }
          w.__tracks.set(el, tr)
          w.__labels.set(el, `${el.nodeName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 24)}"`)
        }
        tr.min = { x: Math.min(tr.min.x, x), y: Math.min(tr.min.y, y) }
        tr.max = { x: Math.max(tr.max.x, x), y: Math.max(tr.max.y, y) }
        if (!moving) {
          const s = tr.still ?? { minX: x, maxX: x, minY: y, maxY: y }
          tr.still = { minX: Math.min(s.minX, x), maxX: Math.max(s.maxX, x), minY: Math.min(s.minY, y), maxY: Math.max(s.maxY, y) }
        }
      }
      if (performance.now() - t0 < 1000)
        requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await open()
  await page.waitForTimeout(1200)
  return page.evaluate(() => {
    const w = window as unknown as { __tracks: Map<Element, { min: { x: number, y: number }, max: { x: number, y: number }, still: { minX: number, maxX: number, minY: number, maxY: number } | null }>, __labels: Map<Element, string> }
    let worstAny = { d: 0, what: '' }
    let worstStill = { d: 0, what: '' }
    for (const [el, t] of w.__tracks) {
      const any = Math.max(t.max.x - t.min.x, t.max.y - t.min.y)
      if (any > worstAny.d)
        worstAny = { d: any, what: w.__labels.get(el)! }
      if (t.still) {
        const still = Math.max(t.still.maxX - t.still.minX, t.still.maxY - t.still.minY)
        if (still > worstStill.d)
          worstStill = { d: still, what: w.__labels.get(el)! }
      }
    }
    return { worstAny, worstStill }
  })
}

const tabBar = (page: Page) => page.locator('[data-tabbar]')
const tgBack = (page: Page) => page.evaluate(() => (window as unknown as { Telegram: { WebView: { receiveEvent: (e: string) => void } } }).Telegram.WebView.receiveEvent('back_button_pressed'))

function expectStable(name: string, r: { worstAny: { d: number, what: string }, worstStill: { d: number, what: string } }) {
  expect(r.worstStill.d, `${name}: ${r.worstStill.what} moved ${r.worstStill.d.toFixed(1)} px after the slide`).toBeLessThanOrEqual(0.5)
  expect(r.worstAny.d, `${name}: ${r.worstAny.what} moved ${r.worstAny.d.toFixed(1)} px`).toBeLessThanOrEqual(2)
}

test('M12b: pages open without the content jumping (realistic API latency)', async ({ page }) => {
  test.setTimeout(90_000)
  await slowApi(page)
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('.hl-home')).toBeVisible()
  await page.waitForTimeout(2500)

  // Activity: the first visit plays the once-per-session row stagger (M5); measure the second.
  await tabBar(page).getByText('Activity', { exact: true }).click()
  await page.waitForTimeout(1500)
  await tabBar(page).getByText('Wallet', { exact: true }).click()
  await page.waitForTimeout(1000)
  expectStable('Activity', await measureOpen(page, () => tabBar(page).getByText('Activity', { exact: true }).click()))

  expectStable('Rewards', await measureOpen(page, () => tabBar(page).getByText('Rewards', { exact: true }).click()))
  expectStable('More (settings)', await measureOpen(page, () => tabBar(page).getByText('More', { exact: true }).click()))
  expectStable('Language', await measureOpen(page, () => page.getByText('Language', { exact: true }).first().click()))
  await tgBack(page)
  await page.waitForTimeout(800)

  await tabBar(page).getByText('Wallet', { exact: true }).click()
  await page.waitForTimeout(1000)
  expectStable('Asset (TRX)', await measureOpen(page, () => page.getByRole('button', { name: /^TRON/ }).first().click()))
  await tgBack(page)
  await page.waitForTimeout(800)

  // The receive methods page (sections stagger class), opened by route.
  expectStable('Receive methods', await measureOpen(page, () => page.evaluate(() => {
    window.history.pushState({}, '', '/receive')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })))
  await expect(page.getByRole('heading', { name: 'How do you want to get USDT?' })).toBeVisible()
})
