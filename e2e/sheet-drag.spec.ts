/**
 * Owner bug (iPhone, 2026-12-04): "sometimes the tray gets stuck halfway when I swipe
 * it down". The sheet's spring transition made the sheet lag behind the finger, and on
 * release vaul read a mid-spring transform, skipped both the close and the reset, and
 * left the sheet half-way. Kept fixed:
 * - a drag past the close threshold (40%) closes the sheet and unmounts it;
 * - a short drag (15%) springs back to the exact open position;
 * - five quick rounds never leave it stuck.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.use({ contextOptions: { reducedMotion: 'no-preference' } })

const SHEET = '.ds-floating-sheet'

async function openSheet(page: Page) {
  await page.getByRole('button', { name: 'Receive', exact: true }).first().click()
  const sheet = page.locator(SHEET)
  await expect(sheet).toBeVisible()
  // The open spring has settled.
  await expect.poll(() => translateY(page)).toBe(0)
  return sheet
}

/** The sheet's rendered vertical offset (0 = fully open), or null when unmounted. */
function translateY(page: Page) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el)
      return null
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
    return Math.round(m.m42)
  }, SHEET)
}

/** Drags the sheet down by `share` of its height, slowly (below vaul's fling speed). */
async function dragDown(page: Page, share: number, ms = 360) {
  const box = (await page.locator(SHEET).boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + 14 // the grabber band
  const dy = box.height * share
  const steps = 12
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x, y + dy * i / steps)
    await page.waitForTimeout(ms / steps)
  }
  await page.mouse.up()
}

test('a sheet dragged 40% closes; 15% springs back to its open position; never stuck', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('[data-tabbar]')).toBeVisible()

  for (let round = 0; round < 5; round++) {
    await openSheet(page)

    // 15%: back to exactly open.
    await dragDown(page, 0.15)
    await expect.poll(() => translateY(page), { timeout: 2000 }).toBe(0)
    await expect(page.getByRole('dialog')).toBeVisible()

    // 40%: closes and unmounts.
    await dragDown(page, 0.4, 240)
    await expect(page.locator(SHEET)).toHaveCount(0, { timeout: 3000 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('the sheet follows the finger 1:1, and a release vaul ignored never leaves it half-way', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('[data-tabbar]')).toBeVisible()
  await openSheet(page)

  // While dragging: no transition, the rendered offset is the finger's.
  const box = (await page.locator(SHEET).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 14)
  await page.mouse.down()
  // Slowly (below vaul's fling speed), so the release springs back.
  for (let i = 1; i <= 6; i++) {
    await page.mouse.move(box.x + box.width / 2, box.y + 14 + i * 15)
    await page.waitForTimeout(60)
  }
  const during = await page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement
    return { duration: getComputedStyle(el).transitionDuration, y: Math.round(new DOMMatrixReadOnly(getComputedStyle(el).transform).m42) }
  }, SHEET)
  expect(during.duration).toBe('0s')
  expect(during.y).toBeGreaterThan(60)
  await page.mouse.up()
  await expect.poll(() => translateY(page), { timeout: 2000 }).toBe(0)

  // vaul skips both the close and the reset when it cannot read the swipe on release
  // (it returns early and keeps its last drag transform inline): the sheet must recover.
  await page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement
    el.style.transition = 'none'
    el.style.transform = 'translate3d(0px, 140px, 0px)'
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  }, SHEET)
  await expect.poll(() => translateY(page), { timeout: 2000 }).toBe(0)
  await expect(page.getByRole('dialog')).toBeVisible()
})
