/**
 * Transaction result states (screen pass 2026-12-04): the success pop and Share
 * receipt only after the chain confirms (KEEP M6), the 429 countdown, and the
 * way out of "not enough balance".
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { clickMain, enterPin, openScenario } from './helpers'

async function send(page: Page, scenario: string, extra: Record<string, string> = {}) {
  await openScenario(page, scenario, 'light', extra)
  await enterPin(page)
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await page.getByRole('group').getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[0])
  await page.locator('input').first().fill(to)
  await clickMain(page, 'Continue', () => expect(page.getByText('Review transfer')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, 'Confirm and send 5 USDT', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
  await enterPin(page)
}

test('confirmed send: steps card, the pop, Done and Share receipt', async ({ page }) => {
  await send(page, 'funded')
  await expect(page).toHaveURL(/status=submitted/)
  await expect(page.getByTestId('result-steps')).toBeVisible()
  // Not celebrated before the chain confirms.
  await expect(page.getByTestId('result-pop')).toHaveCount(0)
  await expect(page.getByTestId('result-pop')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('[data-bottom-action=main]:visible')).toHaveText('Done')
  await expect(page.getByRole('button', { name: 'Share receipt' })).toBeVisible()
})

test('429: Try again waits out Retry-After', async ({ page }) => {
  await send(page, 'funded', { fail: 'RATE_LIMITED' })
  await expect(page).toHaveURL(/status=failed/)
  await expect(page.locator('[data-bottom-action=main]:visible')).toHaveText(/Try again in \d+ s/)
  await expect(page.locator('[data-bottom-action=main]:visible')).toHaveAttribute('data-active', 'false')
})

test('not enough balance: Not sent, with the ways to fix it', async ({ page }) => {
  await send(page, 'funded', { fail: 'INSUFFICIENT_BALANCE' })
  await expect(page.getByRole('heading', { name: 'Not sent' })).toBeVisible()
  await expect(page.getByText('Get TRX with USDT')).toBeVisible()
  await expect(page.getByText('Receive USDT')).toBeAttached()
})
