/**
 * Exchange (USDT -> TRX), the money path: the client's own guards (minimum,
 * balance), the rate sheet, and review -> sign -> relay -> result. Mock info:
 * rate 3.62, service fee 1 USDT, minimum 5 USDT.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario, sheetPrimary } from './helpers'

async function openExchange(page: Page) {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  // Balances load with Home: leave only once they are in the store (the screen reads them).
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, '/wallet-exchange')
  await expect(page.getByTestId('exchange-review')).toBeVisible()
  // The rate and the balance load first (Max and the guards read them).
  await expect(page.getByTestId('exchange-rate')).toContainText('3.62')
  await expect(page.getByText('250.75 USDT')).toBeVisible()
}

const keypad = (page: Page) => page.getByRole('group', { name: 'Amount keypad' })

async function typeAmount(page: Page, digits: string) {
  for (const d of digits)
    await keypad(page).getByRole('button', { name: d, exact: true }).click()
}

test('the minimum is enforced before reviewing, and the amount can be fixed', async ({ page }) => {
  await openExchange(page)
  await typeAmount(page, '2')
  await page.getByTestId('exchange-review').click()
  await expect(page.getByRole('alert')).toHaveText('The minimum is 5 USDT.')
  await expect(page).toHaveURL(/wallet-exchange/)

  // The next key clears the error and a valid amount reaches the review sheet.
  await typeAmount(page, '0')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByTestId('exchange-review').click()
  await expect(page.getByText('Confirm exchange')).toBeVisible()
  await expect(sheetPrimary(page)).toHaveText('Exchange 20 USDT')
  // (20 - 1) * 3.62 = 68.78 after the service fee.
  await expect(page.getByText('68.78')).toBeVisible()
})

test('more than the balance is refused and Review stays inactive', async ({ page }) => {
  await openExchange(page)
  await page.getByText('Max', { exact: true }).first().click()
  const pay = page.getByTestId('exchange-pay-amount')
  await expect(pay).not.toHaveAttribute('aria-label', 'You pay: 0 USDT')
  // One more digit than the balance allows.
  await typeAmount(page, '9')
  await expect(page.getByRole('alert')).toHaveText('Insufficient funds.')
  await expect(page.getByTestId('exchange-review')).toBeDisabled()
})

test('the rate row explains fee, minimum and that the network fee is included', async ({ page }) => {
  await openExchange(page)
  await page.getByTestId('exchange-rate').click()
  await expect(page.getByText('How the rate is calculated')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Service fee' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Network fee' })).toBeVisible()
  await expect(page.getByText('Included', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Minimum' })).toBeVisible()
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(page.getByText('How the rate is calculated')).toHaveCount(0)
})

test('the swap stays one-way until a second pair exists', async ({ page }) => {
  await openExchange(page)
  await page.getByRole('button', { name: 'Swap direction' }).click()
  await expect(page.getByText('Only USDT → TRX for now')).toBeVisible()
})

test('exchange 20 USDT: review, passcode, submitted, then confirmed on chain', async ({ page }) => {
  await openExchange(page)
  await typeAmount(page, '20')
  await page.getByTestId('exchange-review').click()
  await sheetPrimary(page).click()

  await expect(page).toHaveURL(/passcode-request/)
  await enterPin(page)
  await expect(page).toHaveURL(/transaction-result\/.+status=submitted&kind=exchange&token=TRX/)
  await expect(page.getByRole('heading', { name: /Exchanging…|Exchange sent/ })).toBeVisible()
  // The mock chain confirms a few seconds after the first status poll.
  await expect(page.getByRole('heading', { name: 'Exchange sent' })).toBeVisible({ timeout: 40_000 })
})

/** Exchange until the passcode, with a scenario/`?fail=` that changes the answer. */
async function exchangeTwenty(page: Page, extra: Record<string, string> = {}, scenario = 'funded') {
  await openScenario(page, scenario, 'light', extra)
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, '/wallet-exchange')
  await expect(page.getByTestId('exchange-rate')).toContainText('3.62')
  await typeAmount(page, '20')
  await page.getByTestId('exchange-review').click()
  await sheetPrimary(page).click()
  await expect(page).toHaveURL(/passcode-request/)
  await enterPin(page)
}

test('an unknown exchange outcome is never "not completed": it may already be in progress', async ({ page }) => {
  await exchangeTwenty(page, {}, 'outcome-unknown')
  await expect(page.getByRole('heading', { name: 'Your exchange may already be in progress' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('heading', { name: 'Exchange not completed' })).toHaveCount(0)
  // The way out is the history, not a second exchange.
  await expect(page.locator('[data-bottom-action=main]:visible')).toHaveText('Check history')
})

test('a previous exchange still confirming: nothing new is sent, the way out is history', async ({ page }) => {
  await exchangeTwenty(page, { fail: 'EXCHANGE_PENDING' })
  // Nothing new was signed/sent (NOT_SENT): the result carries the reason and sends you to history.
  await expect(page).toHaveURL(/status=failed&kind=exchange/)
  await expect(page.getByText('Your previous exchange is still being confirmed.', { exact: false })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/EXCHANGE_PENDING/)).toBeVisible()
  await expect(page.locator('[data-bottom-action=main]:visible')).toHaveText('Check history')
})
