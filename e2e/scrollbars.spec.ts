/**
 * Owner (2026-12-05): "don't show scroll bars everywhere in app". The bars were the
 * last piece of web chrome left in a Telegram surface. Removing them must not remove
 * scrolling: this asserts no bar, no reserved gutter, and a scroller that still moves.
 */
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'scrollbar-width: one engine is enough')

test('no visible scrollbars, and the page still scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  // Activity always overflows, so there is something to scroll.
  await page.locator('[data-tabbar]').getByText('Activity').click()
  await page.waitForTimeout(400)

  const m = await page.evaluate(() => {
    const root = document.getElementById('root')!
    const style = getComputedStyle(root)
    const before = root.scrollTop
    root.scrollTop = 400
    const chips = document.querySelector('.hl-quick') as HTMLElement | null
    return {
      width: style.scrollbarWidth,
      gutter: root.offsetWidth - root.clientWidth,
      range: root.scrollHeight - root.clientHeight,
      scrolled: root.scrollTop > before,
      chipsGutter: chips ? chips.offsetHeight - chips.clientHeight : 0,
    }
  })

  expect(m.width).toBe('none')
  expect(m.gutter).toBe(0)
  expect(m.range).toBeGreaterThan(200)
  expect(m.scrolled).toBe(true)
  expect(m.chipsGutter).toBe(0)
})
