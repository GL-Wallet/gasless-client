/**
 * The amount keypad is docked to the bottom edge on every viewport (owner bug:
 * Exchange in a tall viewport left an empty band under it). Its panel reaches
 * the bottom edge (the safe area is its inner padding): bottom == viewport
 * bottom (safe area 0 in the mock) ± 2 px. Also after a window resize.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'layout check: one engine is enough')

const SIZES = [[390, 844], [390, 1000], [360, 640]] as const

async function padBottom(page: Page) {
  const pad = page.getByRole('group', { name: 'Amount keypad' })
  await expect(pad).toBeVisible()
  await page.waitForTimeout(400)
  return page.evaluate(() => {
    const el = document.querySelector('[data-keypad-dock] [role=group]')!
    return { bottom: el.getBoundingClientRect().bottom, vh: window.innerHeight }
  })
}

for (const [width, height] of SIZES) {
  test(`amount keypad docked at ${width}x${height} (exchange, send)`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openScenario(page, 'funded', 'dark')
    await enterPin(page)
    await expect(page.locator('[data-tabbar]')).toBeVisible()
    for (const path of ['/wallet-exchange', '/wallet-transfer/USDT']) {
      await page.goto(path)
      const { bottom, vh } = await padBottom(page)
      expect(Math.abs(bottom - vh), `${path}: keypad bottom ${bottom} vs viewport ${vh}`).toBeLessThanOrEqual(2)
      // The CTA sits directly above the keypad.
      const cta = await page.locator('[data-keypad-screen] button.tgui-button, [data-send-cta], [data-testid=exchange-review]').last().boundingBox()
      const top = await page.locator('[data-keypad-dock]').boundingBox()
      expect(top!.y - (cta!.y + cta!.height)).toBeLessThanOrEqual(12)
    }
  })
}

test('amount keypad stays docked after the window grows', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('[data-tabbar]')).toBeVisible()
  await page.goto('/wallet-exchange')
  await padBottom(page)
  await page.setViewportSize({ width: 390, height: 1000 })
  await expect.poll(async () => Math.abs((await padBottom(page)).bottom - 1000)).toBeLessThanOrEqual(2)
})
