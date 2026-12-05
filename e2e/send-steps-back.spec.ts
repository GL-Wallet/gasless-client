/**
 * Send: Back closes the review sheet with the step that opened it (send-flow
 * spec, "The user goes back from the recipient step": Back while the review
 * sheet is open closes it and lands on the previous step, and nothing is
 * signed).
 *
 * `keep/back.spec.ts` walks routes and `send-edge.spec.ts` the guards; neither
 * presses Back inside Send's steps, so a Back that both closed the sheet and
 * skipped a step (or left Send entirely) had no test to catch it.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario } from './helpers'

/** Telegram's BackButton (header Back, Android system Back, iOS edge swipe). */
const pressBack = (page: Page) => page.evaluate(() => window.__GASLESS_PRESS_BACK__!())

const keypad = (page: Page) => page.getByRole('group', { name: 'Amount keypad' })

async function openAmountStep(page: Page) {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  // The amount screen reads the balances (Max, the fee guard).
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, '/wallet-transfer')
  await expect(keypad(page)).toBeVisible()
  await keypad(page).getByRole('button', { name: '5', exact: true }).click()
  await expect(page.getByLabel('Amount: 5 USDT')).toBeVisible()
}

async function goToRecipient(page: Page) {
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[0])
  await page.locator('input').first().fill(to)
  await expect(page.getByText('Valid TRON address')).toBeVisible()
}

test('Back with the review sheet open closes it and lands on the amount step, nothing signed', async ({ page }) => {
  await openAmountStep(page)
  await goToRecipient(page)
  await page.locator('[data-bottom-action=main]:visible').click()
  await expect(page.getByText('Review transfer')).toBeVisible()

  await pressBack(page)

  // The sheet is gone, and so is the step that owned it: one step back, not two.
  await expect(page.getByText('Review transfer')).toHaveCount(0)
  await expect(page).toHaveURL(/\/wallet-transfer(\?|$)/)
  await expect(page).not.toHaveURL(/step=to/)
  // The amount step, with what the user typed still there.
  await expect(keypad(page)).toBeVisible()
  await expect(page.getByLabel('Amount: 5 USDT')).toBeVisible()
  // Nothing was signed: no passcode prompt, no result screen.
  await expect(page).not.toHaveURL(/passcode|transaction-result/)
})

test('Back on the recipient step returns to the amount step with the amount and token kept', async ({ page }) => {
  await openAmountStep(page)
  await goToRecipient(page)

  await pressBack(page)

  await expect(page).toHaveURL(/\/wallet-transfer(\?|$)/)
  await expect(keypad(page)).toBeVisible()
  await expect(page.getByLabel('Amount: 5 USDT')).toBeVisible()
  // The recipient survived the step back too: the CTA already points at the review.
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Review transfer')).toBeVisible()
})
