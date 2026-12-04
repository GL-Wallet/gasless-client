/**
 * Backend error contract (gasless-server spec 009 §3-4) in mock mode: the first
 * POST /transfer answers `?fail=<CODE>` (src/dev/mock/errors.ts). Every code
 * gets its own message; UNKNOWN is never "failed"; the standard-fee retry is
 * offered only for a relay refusal; `?relay=` settles an unknown outcome.
 * The mapping is browser-independent, so the matrix runs in Chromium only.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { clickMain, enterPin, openScenario } from './helpers'

async function sendTenUsdt(page: Page, scenario: string, extra: Record<string, string>) {
  await openScenario(page, scenario, 'light', extra)
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await expect(page).toHaveURL(/wallet-transfer/)
  await page.getByRole('group').getByRole('button', { name: '1', exact: true }).click()
  await page.getByRole('group').getByRole('button', { name: '0', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[1])
  await page.locator('input').first().fill(to)
  await clickMain(page, 'Continue', () => expect(page.getByText('Review transfer')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, 'Confirm and send 10 USDT', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
  await enterPin(page)
}

const STANDARD_FEE_DIALOG = 'Transaction Failed with Optimized Fee'
const MAY_BE_SENT = /may already be sent/i

interface Case { code: string, status: 'failed' | 'unknown' | 'submitted', text: string | RegExp, standardFee?: boolean }

const CASES: Case[] = [
  { code: 'TX_INVALID', status: 'failed', text: 'The transaction is invalid. Sign it again.' },
  { code: 'TX_EXPIRED', status: 'failed', text: 'The transaction expired before it was sent. Nothing was charged; sign again.' },
  { code: 'TX_EXPIRES_SOON', status: 'failed', text: 'The transaction expires too soon to be sent. Nothing was sent; sign again.' },
  { code: 'TX_REJECTED', status: 'failed', text: 'The network refused the transaction. Nothing was sent.' },
  { code: 'RELAY_REJECTED', status: 'failed', text: 'The transaction was refused. Nothing was sent.', standardFee: true },
  { code: 'AMOUNT_INVALID', status: 'failed', text: 'Enter an amount greater than zero.' },
  { code: 'AMOUNT_TOO_LOW', status: 'failed', text: 'The amount is below the minimum of 5.' },
  { code: 'FEE_INVALID', status: 'failed', text: 'The network fee transaction is invalid. Sign again.' },
  { code: 'FEE_TOO_LOW', status: 'failed', text: 'The fee changed to 7.25 TRX. Nothing was sent; confirm the new fee.' },
  { code: 'INSUFFICIENT_BALANCE', status: 'failed', text: 'Not enough balance for this payment.' },
  { code: 'BANK_EMPTY', status: 'failed', text: 'The exchange cannot pay this amount now. Try a smaller amount or later.' },
  { code: 'FEE_PAYER_MISMATCH', status: 'failed', text: 'Pay the fee from the same account that sends the USDT.' },
  { code: 'RATE_LIMITED', status: 'failed', text: 'Too many attempts. Try again in 42 s.' },
  { code: 'DUPLICATE', status: 'failed', text: 'This signed transaction was already used. Sign a new one.' },
  { code: 'BATCH_IN_PROGRESS', status: 'failed', text: 'This batch is still being processed. Wait for it to finish.' },
  { code: 'BATCH_CONFIRMING', status: 'failed', text: 'These payments are being confirmed on the network. Do not sign them again.' },
  { code: 'NOTHING_TO_RETRY', status: 'failed', text: 'There is nothing to retry in this batch.' },
  { code: 'VALIDATION_FAILED', status: 'failed', text: 'Some details are missing or invalid.' },
  { code: 'UNAUTHORIZED', status: 'failed', text: 'Session expired. Reopen the app.' },
  { code: 'TX_REVERTED', status: 'failed', text: 'The payment failed on the network. No funds were moved.' },
  { code: 'EXCHANGE_PENDING', status: 'failed', text: 'Your previous exchange is still being confirmed. Wait before exchanging again.' },
  { code: 'FEE_UNAVAILABLE', status: 'failed', text: 'The fee is unavailable right now. Nothing was sent; try again shortly.', standardFee: true },
  { code: 'SERVICE_UNAVAILABLE', status: 'failed', text: 'The service is temporarily unavailable. Nothing was sent; try again shortly.', standardFee: true },
  { code: 'IN_PROGRESS', status: 'unknown', text: 'This payment is already being processed. Please wait.' },
  { code: 'OUTCOME_UNKNOWN', status: 'unknown', text: 'Your payment is being confirmed. Do not send it again.' },
  { code: 'PAYOUT_UNKNOWN', status: 'unknown', text: 'Your USDT arrived; the TRX payout is being checked. Do not send again.' },
  { code: 'INTERNAL', status: 'unknown', text: MAY_BE_SENT },
  { code: 'PENDING_202', status: 'unknown', text: MAY_BE_SENT },
  { code: 'ALREADY_BROADCAST', status: 'submitted', text: 'Your wallet already sent this transfer. No fee was taken.' },
]

test.describe('backend error contract (send)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'mapping is browser-independent')

  for (const c of CASES) {
    test(`${c.code} → ${c.status}`, async ({ page }) => {
      // The relay status stays open, so an unknown result is not settled under the test.
      await sendTenUsdt(page, 'funded', { fail: c.code, relay: 'PENDING' })
      await expect(page).toHaveURL(new RegExp(`transaction-result/.+status=${c.status}`))
      await expect(page.getByText(c.text).first()).toBeVisible()
      if (c.status === 'unknown') {
        await expect(page.getByText(MAY_BE_SENT).first()).toBeVisible()
        await expect(page.getByText('Not sent', { exact: true })).toHaveCount(0)
      }
      if (c.status === 'failed') {
        // Offered only for a relay refusal with proof nothing was sent. The
        // dialog opens in the same tick as the result, which is visible by now.
        const dialog = page.getByText(STANDARD_FEE_DIALOG)
        if (c.standardFee)
          await expect(dialog).toBeVisible()
        else
          await expect(dialog).toHaveCount(0, { timeout: 1500 })
      }
    })
  }

  test('an unknown outcome settles through the relay status: SUCCESS → sent', async ({ page }) => {
    await sendTenUsdt(page, 'outcome-unknown', { relay: 'SUCCESS' })
    await expect(page).toHaveURL(/status=submitted/, { timeout: 15_000 })
    await expect(page.getByText(MAY_BE_SENT)).toHaveCount(0)
  })

  test('an unknown outcome settles through the relay status: NOT_SENT → not sent, sign again', async ({ page }) => {
    await sendTenUsdt(page, 'outcome-unknown', { relay: 'NOT_SENT' })
    await expect(page).toHaveURL(/status=failed/, { timeout: 15_000 })
    await expect(page.getByText('The transaction expired before it was sent. Nothing was charged; sign again.').first()).toBeVisible()
  })

  test('without a relay verdict the unknown result stays "may already be sent"', async ({ page }) => {
    await sendTenUsdt(page, 'outcome-unknown', {})
    await expect(page).toHaveURL(/status=unknown/)
    // Two relay polls answered PENDING: the page must still say "may already be sent".
    await expect.poll(() => page.evaluate(() => (window as unknown as { __mockRelayPolls?: number }).__mockRelayPolls ?? 0), { timeout: 20_000 }).toBeGreaterThanOrEqual(2)
    await expect(page).toHaveURL(/status=unknown/)
    await expect(page.getByText(MAY_BE_SENT).first()).toBeVisible()
  })
})
