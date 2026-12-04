/**
 * Owner bugs (real iPhone, 2026-12-04), kept fixed:
 * - "transaction rows redraw with a blink": a background refetch must neither re-create
 *   a history row (same DOM node before and after) nor dip its opacity;
 * - "the asset page header jumps": opening the asset page shifts nothing (CLS 0) and the
 *   hero stays where it first painted.
 * - Edge swipe back (iOS): a drag from the left edge goes back; a short drag springs back.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'DOM identity, layout shifts and CDP touch: Chromium')
test.use({ contextOptions: { reducedMotion: 'no-preference' } })

const ROWS = 'button.hl-row-56, [data-testid=activity-list] button, [data-testid=asset-history] button.tgui-cell, [data-testid=asset-history] button'

/** Counts history requests (axios XHR and fetch) so the test knows a refetch happened. */
async function countRequests(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __historyRequests: number }
    w.__historyRequests = 0
    const open = XMLHttpRequest.prototype.open
    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]) {
      if (/\/v1\/accounts\//.test(String(args[1])))
        w.__historyRequests++
      return (open as (...a: unknown[]) => void).apply(this, args)
    } as typeof XMLHttpRequest.prototype.open
    const f = window.fetch
    window.fetch = (input, init) => {
      if (/\/v1\/accounts\//.test(String(input instanceof Request ? input.url : input)))
        w.__historyRequests++
      return f(input, init)
    }
  })
}

async function watchRows(page: Page) {
  await page.evaluate((sel) => {
    const w = window as unknown as { __rows: Element[], __minOpacity: number, __watch: boolean }
    w.__rows = [...document.querySelectorAll(sel)]
    w.__minOpacity = 1
    w.__watch = true
    const opacity = (el: Element | null) => {
      let o = 1
      for (let n = el; n && n !== document.body; n = n.parentElement)
        o *= Number(getComputedStyle(n).opacity)
      return o
    }
    const tick = () => {
      if (!w.__watch)
        return
      for (const r of w.__rows) {
        if (r.isConnected)
          w.__minOpacity = Math.min(w.__minOpacity, opacity(r))
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, ROWS)
}

async function refetchInBackground(page: Page) {
  // React Query refetches stale queries when the app becomes visible again.
  await page.evaluate(() => {
    window.dispatchEvent(new Event('visibilitychange'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => page.evaluate(() => (window as unknown as { __historyRequests: number }).__historyRequests)).toBeGreaterThan(0)
  await page.waitForTimeout(1200)
  return page.evaluate((sel) => {
    const w = window as unknown as { __rows: Element[], __minOpacity: number, __watch: boolean }
    w.__watch = false
    const now = [...document.querySelectorAll(sel)]
    return { before: w.__rows.length, kept: w.__rows.filter(r => r.isConnected && now.includes(r)).length, minOpacity: w.__minOpacity }
  }, ROWS)
}

test('history rows keep their DOM nodes and never flash on a background refetch', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('button.hl-row-56').first()).toBeVisible()
  await page.waitForTimeout(1500)
  await countRequests(page)

  // Home: Recent activity.
  await watchRows(page)
  const home = await refetchInBackground(page)
  expect(home.before).toBeGreaterThan(0)
  expect(home.kept, 'Home rows re-created by a refetch').toBe(home.before)
  expect(home.minOpacity, 'Home rows flashed').toBeGreaterThan(0.99)

  // Activity tab.
  await page.locator('[data-tabbar]').getByText('Activity').click()
  await expect(page.locator('[data-testid=activity-list] button').first()).toBeVisible()
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    (window as unknown as { __historyRequests: number }).__historyRequests = 0
  })
  await watchRows(page)
  const activity = await refetchInBackground(page)
  expect(activity.before).toBeGreaterThan(5)
  expect(activity.kept, 'Activity rows re-created by a refetch').toBe(activity.before)
  expect(activity.minOpacity, 'Activity rows flashed').toBeGreaterThan(0.99)
})

test('the asset page opens without a layout shift', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('[data-tabbar]')).toBeVisible()
  // Home prefetches the asset history while idle.
  await page.waitForTimeout(2500)
  await page.evaluate(() => {
    const w = window as unknown as { __cls: number }
    w.__cls = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as Array<PerformanceEntry & { value: number, hadRecentInput: boolean }>) {
        if (!e.hadRecentInput)
          w.__cls += e.value
      }
    }).observe({ type: 'layout-shift' })
  })
  await page.getByRole('button', { name: /^Dollars/ }).first().click()
  await expect(page).toHaveURL(/\/transactions\/USDT/)
  const tops = await page.evaluate(async () => {
    const out: number[] = []
    const t0 = performance.now()
    while (performance.now() - t0 < 1000) {
      await new Promise(r => requestAnimationFrame(r))
      const h = document.querySelector('[data-testid=asset-hero] .walt-amount')
      if (h)
        out.push(Math.round(h.getBoundingClientRect().top))
    }
    return out
  })
  expect(new Set(tops).size, `hero amount top per frame: ${tops.join(',')}`).toBe(1)
  await expect(page.locator('[data-testid=asset-history] button').first()).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBe(0)
})

async function edgeSwipe(page: Page, toX: number, steps = 12) {
  const cdp = await page.context().newCDPSession(page)
  const y = 420
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 8, y }] })
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 8 + (toX - 8) * i / steps, y }] })
    await page.waitForTimeout(24)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test.describe('edge swipe back', () => {
  test.use({ hasTouch: true })

  test('a drag from the left edge goes back; a short slow drag springs back', async ({ page }) => {
    await openScenario(page, 'funded', 'dark')
    await enterPin(page)
    await expect(page.locator('[data-tabbar]')).toBeVisible()
    await page.getByRole('button', { name: 'Send', exact: true }).first().click()
    await page.getByText('A TRON address').click()
    await expect(page).toHaveURL(/wallet-transfer/)
    await page.waitForTimeout(600)

    // 20% of the width, slowly: stays.
    await edgeSwipe(page, 80, 20)
    await page.waitForTimeout(700)
    await expect(page).toHaveURL(/wallet-transfer/)
    expect(await page.evaluate(() => document.getElementById('stage')!.style.transform)).toBe('')

    // Past 35%: back to Home.
    await edgeSwipe(page, 260)
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('.hl-home')).toBeVisible()
    await page.waitForTimeout(600)
    expect(await page.evaluate(() => document.querySelectorAll('.nav-ghost').length)).toBe(0)

    // Tab roots never take the swipe.
    await edgeSwipe(page, 300)
    await page.waitForTimeout(500)
    await expect(page.locator('.hl-home')).toBeVisible()
  })
})
