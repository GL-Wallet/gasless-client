/**
 * The chain's own verdicts (KEEP M6): a transfer the network rejects, one it
 * never confirms, and an exchange whose TRX payout the network rejects.
 * `?txstatus=failed|pending` changes what TronGrid reports for every txid
 * (src/dev/mock/handlers.ts), so the result page's polling is what is tested.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, clickMain, enterPin, gotoPath, openScenario, sheetPrimary } from './helpers'

const mainPill = (page: Page) => page.locator('[data-bottom-action=main]:visible').last()

async function sendUsdt(page: Page, extra: Record<string, string>) {
  await openScenario(page, 'funded', 'light', extra)
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75 })
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await page.getByRole('group').getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[0])
  await page.locator('input').first().fill(to)
  await clickMain(page, 'Continue', () => expect(page.getByText('Review transfer')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, 'Confirm and send 5 USDT', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
  await enterPin(page)
}

test('the network rejects the transfer: said plainly, Try again, no celebration', async ({ page }) => {
  await sendUsdt(page, { txstatus: 'failed' })
  // ErrorState's title is text, not a heading role.
  await expect(page.getByText('The network rejected the transfer', { exact: true })).toBeVisible({ timeout: 40_000 })
  await expect(page.getByText('Your USDT did not move.', { exact: false })).toBeVisible()
  await expect(page.getByTestId('result-pop')).toHaveCount(0)
  await expect(mainPill(page)).toHaveText('Try again')
})

test('the network never confirms: it keeps saying Sending… and never celebrates', async ({ page }) => {
  await sendUsdt(page, { txstatus: 'pending' })
  await expect(page.getByRole('heading', { name: 'Sending…', exact: true })).toBeVisible()
  // Long enough for a confirmed send to celebrate (the mock confirms in ~3 s).
  await page.waitForTimeout(7000)
  await expect(page.getByTestId('result-pop')).toHaveCount(0)
  // 'Sent' exactly (the steps card has a "Sent to the TRON network" line, a substring of it).
  await expect(page.getByRole('heading', { name: 'Sent', exact: true })).toHaveCount(0)
  await expect(mainPill(page)).toHaveText('Done')
})

test('the network rejects the exchange payout: Exchange rejected, not "sent"', async ({ page }) => {
  await openScenario(page, 'funded', 'light', { txstatus: 'failed' })
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, '/wallet-exchange')
  await expect(page.getByTestId('exchange-rate')).toContainText('3.62')
  const pad = page.getByRole('group', { name: 'Amount keypad' })
  for (const d of '20')
    await pad.getByRole('button', { name: d, exact: true }).click()
  await page.getByTestId('exchange-review').click()
  await sheetPrimary(page).click()
  await expect(page).toHaveURL(/passcode-request/)
  await enterPin(page)

  await expect(page.getByText('The network rejected the exchange', { exact: true })).toBeVisible({ timeout: 40_000 })
  await expect(page.getByRole('heading', { name: 'Exchange sent', exact: true })).toHaveCount(0)
  await expect(mainPill(page)).toHaveText('Try again')
})
