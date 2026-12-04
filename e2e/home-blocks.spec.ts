/**
 * Home blocks (owner ask: Home must not look empty below): rewards, fee fuel,
 * quick send and "saved this month" render in the funded scenario, and closing
 * every promo leaves no gap between the actions and the assets.
 */
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test('funded Home renders the blocks', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  for (const id of ['home-rewards', 'home-fuel', 'home-quick-send', 'home-saved']) {
    const block = page.getByTestId(id)
    // The blocks move below "Recent activity" once history loads: retry the scroll.
    await expect(async () => {
      await block.scrollIntoViewIfNeeded({ timeout: 2000 })
      await expect(block, id).toBeInViewport({ timeout: 1000 })
    }).toPass({ timeout: 15_000 })
  }
  await expect(page.getByTestId('home-fuel')).toContainText(/covers about \d+ transfers/)
  await expect(page.getByTestId('home-saved')).toContainText('on fees this month')
})

test('closing every promo leaves no gap', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  const track = page.getByTestId('promo-track')
  await expect(track).toBeVisible()
  // Close slides one by one until the carousel is gone (each ✕ removes its slide).
  const slides = track.locator('.hl-promo')
  for (let n = await slides.count(); n > 0; n--) {
    await track.getByRole('button', { name: 'Hide' }).first().click()
    await expect(slides).toHaveCount(n - 1)
  }
  await expect(track).toHaveCount(0)
  const actions = await page.getByRole('navigation', { name: 'Actions' }).boundingBox()
  const assets = await page.getByRole('button', { name: /^Dollars, / }).boundingBox()
  // The actions' own 5 px bottom margin plus the 12 px stack gap: nothing left of the 112 pt card.
  expect(assets!.y - (actions!.y + actions!.height)).toBeLessThan(24)
})
