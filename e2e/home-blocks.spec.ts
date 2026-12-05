/**
 * Home blocks (owner 2026-12-04, "Home feels overloaded"): AT MOST ONE contextual
 * card, claimable rewards (only from the server minimum) first, else fee fuel
 * only when low. Quick send lives on the Send recipient step ("Recent"), and there
 * is no "saved this month". Closing every promo leaves no gap.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

const CARDS = ['home-rewards', 'home-fuel', 'home-quick-send', 'home-saved']

async function cardsShown(page: Page) {
  // Let the history, rewards and fee range load first.
  await expect(page.getByText('Recent activity')).toBeVisible()
  await page.waitForTimeout(800)
  const shown: string[] = []
  for (const id of CARDS) {
    if (await page.getByTestId(id).count())
      shown.push(id)
  }
  return shown
}

test('claimable rewards are the one card', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.getByTestId('home-rewards')).toContainText('8.3 TRX to claim')
  expect(await cardsShown(page)).toEqual(['home-rewards'])
})

test('rewards under the server minimum and enough TRX: no card', async ({ page }) => {
  await openScenario(page, 'funded', 'dark', { reward: '3.2' })
  await enterPin(page)
  expect(await cardsShown(page)).toEqual([])
})

test('low fee fuel is the one card', async ({ page }) => {
  await openScenario(page, 'low-fuel', 'dark')
  await enterPin(page)
  await expect(page.getByTestId('home-fuel')).toContainText('covers about 2 transfers')
  expect(await cardsShown(page)).toEqual(['home-fuel'])
})

test('Send shows the recent recipients as a row; a tap fills the recipient', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await page.getByRole('group').getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  const recent = page.getByTestId('send-recent')
  await expect(recent).toBeVisible()
  const first = recent.getByRole('button').first()
  await first.click()
  await expect(page.getByText('Valid TRON address')).toBeVisible()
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
  const card = page.locator('.hl-card').filter({ has: page.getByRole('button', { name: /^Dollars, / }) })
  // The actions' own 5 px bottom margin plus the 12 px stack gap: nothing left of the 112 pt card.
  // Polled: the carousel's slot collapses for a moment after its last slide leaves.
  await expect.poll(async () => {
    const actions = await page.getByRole('navigation', { name: 'Actions' }).boundingBox()
    const assets = await card.boundingBox()
    return assets!.y - (actions!.y + actions!.height)
  }).toBeLessThan(24)

  /**
   * Owner bug (forensic #4/#5): the relay fee leg of a gasless send showed up in the
   * history as "Gasless exchange −3.5 TRX", and Tx details showed "Network fee —".
   * The fee leg is its own row labelled "Network fee" (never an exchange), and the
   * details resolve the amount from the paired leg instead of printing a dash.
   * Mock: the 5.6 TRX transfer to the deposit address one day ago pairs with the
   * 74.25 USDT send at the same minute; the 2.8 TRX row sits outside /fees/range.
   */
  test('the relay fee leg reads "Network fee", and its details have no dash', async ({ page }) => {
    await openScenario(page, 'funded', 'dark')
    await enterPin(page)
    const recent = page.locator('section[aria-label="Recent activity"]')
    await expect(recent).toBeVisible()
    await recent.getByRole('button', { name: 'See all' }).click()

    const list = page.getByTestId('activity-list')
    await expect(list).toBeVisible()
    const feeRow = list.getByRole('button', { name: /Network fee/ })
    await expect(feeRow).toHaveCount(1)
    await expect(feeRow).toContainText('Network fee')
    await expect(feeRow).toContainText('−5.6 TRX')
    // Never "Gasless exchange" for a fee: no row here is a swap.
    await expect(list.getByRole('button', { name: /Gasless exchange/ })).toHaveCount(0)
    // The out-of-range TRX row stays an ordinary send to the deposit address.
    await expect(list.getByRole('button', { name: /−2\.8 TRX/ })).toHaveCount(1)

    await feeRow.click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByTestId('tx-timeline')).toBeVisible()
    // The mock receipt knows the fee of this transfer: it is a real amount, not "—".
    await expect(sheet.getByText('3.45 TRX')).toBeVisible()
    await expect(sheet.getByText('—', { exact: true })).toHaveCount(0)
  })
})
