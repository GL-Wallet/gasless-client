/**
 * Owner bug (Telegram Desktop, 416×760): the on-screen keypad ate half the
 * window and clipped the "You receive" card. Desktop platforms hide the pad and
 * type with the physical keyboard (Enter = primary action, Esc = back); short
 * phones compress the cards so nothing overlaps.
 */
import { expect, test } from '@playwright/test'
import { enterPin, openScenario, typePin } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'layout and keyboard: one engine is enough')

test('desktop: no keypad on Exchange and Send; typing, Enter and Esc work', async ({ page }) => {
  await page.setViewportSize({ width: 416, height: 760 })
  await openScenario(page, 'funded', 'light', { platform: 'tdesktop' })
  await typePin(page)
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()

  // Esc = back (Home -> Exchange -> Esc).
  await page.getByRole('button', { name: 'Exchange', exact: true }).first().click()
  await expect(page.getByText('Type the amount')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/wallet-exchange/)

  await page.goto('/wallet-exchange')
  await expect(page.getByTestId('exchange-pay-amount')).toHaveText(/^0/)
  await expect(page.getByRole('group', { name: 'Amount keypad' })).toHaveCount(0)
  await expect(page.getByText('Type the amount')).toBeVisible()
  await page.keyboard.type('12.5', { delay: 30 })
  await expect(page.getByTestId('exchange-pay-amount')).toHaveText('12.5')
  await page.keyboard.press('Backspace')
  await expect(page.getByTestId('exchange-pay-amount')).toHaveText('12.')
  // Enter = Review order.
  await expect(page.getByTestId('exchange-review')).toBeEnabled()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Confirm exchange')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Confirm exchange')).toBeHidden()
  // Chips sit right above the CTA.
  const chips = await page.getByTestId('amount-chips').boundingBox()
  const cta = await page.getByTestId('exchange-review').boundingBox()
  expect(cta!.y - (chips!.y + chips!.height)).toBeLessThanOrEqual(12)

  await page.goto('/wallet-transfer/USDT')
  await expect(page.getByRole('group', { name: 'Amount keypad' })).toHaveCount(0)
  await expect(page.getByText('Type the amount')).toBeVisible()
  await page.keyboard.type('10', { delay: 30 })
  await expect(page.getByLabel(/Amount: 10 USDT/)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/step=to/)
})

for (const width of [360, 390]) {
  test(`mobile ${width}x640: the Exchange cards never overlap the chips`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 })
    await openScenario(page, 'funded', 'light')
    await enterPin(page)
    await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
    await page.goto('/wallet-exchange')
    await expect(page.getByRole('group', { name: 'Amount keypad' })).toBeVisible()
    await page.keyboard.type('25', { delay: 30 })
    await page.waitForTimeout(500)
    const cards = await page.locator('.walt-swap').last().boundingBox()
    const rate = await page.locator('[data-rate-row]').boundingBox()
    const chips = await page.getByTestId('amount-chips').boundingBox()
    expect(cards!.y + cards!.height).toBeLessThanOrEqual(chips!.y)
    expect(rate!.y + rate!.height).toBeLessThanOrEqual(chips!.y)
  })
}
