/**
 * Send amount field, the two guards `send-edge.spec.ts` does not cover: an empty
 * or zero amount (nothing to send: Continue must stay off, and pressing it must
 * not advance), and the keys the keypad refuses (a seventh decimal), which must
 * leave the typed amount untouched instead of silently truncating a payment.
 *
 * `send-edge.spec.ts` owns the recipient problems, the over-balance fix and the
 * TRX-fee cases; this file owns "what happens to the number while typing".
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario } from './helpers'

const keypad = (page: Page) => page.getByRole('group', { name: 'Amount keypad' })

async function openAmount(page: Page) {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, '/wallet-transfer')
  await expect(keypad(page)).toBeVisible()
}

async function type(page: Page, keys: string) {
  for (const key of keys)
    await keypad(page).getByRole('button', { name: key, exact: true }).click()
}

test('an empty amount cannot advance, and a typed zero is not an amount either', async ({ page }) => {
  await openAmount(page)
  const cta = page.getByRole('button', { name: 'Choose recipient' })

  // Nothing typed: the next step is offered but off.
  await expect(cta).toBeVisible()
  await expect(cta).toBeDisabled()
  await cta.click({ force: true })
  await expect(page).toHaveURL(/\/wallet-transfer(\?|$)/)

  // Zero is a number the keypad accepts but the app must not treat as a payment.
  await type(page, '0')
  await expect(page.getByLabel('Amount: 0 USDT')).toBeVisible()
  await expect(cta).toBeDisabled()
  await cta.click({ force: true })
  await expect(page).toHaveURL(/\/wallet-transfer(\?|$)/)

  // And the guard is about the amount, not a permanently dead button.
  await type(page, '5')
  await expect(page.getByLabel('Amount: 5 USDT')).toBeVisible()
  await expect(cta).toBeEnabled()
  await cta.click()
  await expect(page).toHaveURL(/step=to/)
})

test('a seventh decimal is refused, so the amount on screen is the amount sent', async ({ page }) => {
  await openAmount(page)
  await type(page, '1.234567')
  await expect(page.getByLabel('Amount: 1.234567 USDT')).toBeVisible()

  // USDT has six decimals on TRON: the key must not become a rounded payment.
  await keypad(page).getByRole('button', { name: '8', exact: true }).click()
  await expect(page.getByLabel('Amount: 1.234567 USDT')).toBeVisible()
  // The refused key did not eat the caret either: the amount still takes input.
  await keypad(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByLabel('Amount: 1.23456 USDT')).toBeVisible()
})

test('a tenth integer digit is refused as well', async ({ page }) => {
  await openAmount(page)
  await type(page, '123456789')
  // 999,999,999.999999 is the largest amount the units model holds.
  await expect(page.getByLabel('Amount: 123,456,789 USDT')).toBeVisible()
  await keypad(page).getByRole('button', { name: '0', exact: true }).click()
  await expect(page.getByLabel('Amount: 123,456,789 USDT')).toBeVisible()
})
