/**
 * Send, the client's own guards (no backend involved): recipient problems are
 * named exactly, an amount over the balance offers a way out, and a TRX send
 * keeps the network fee in the wallet. The money path itself is covered by
 * smoke / error-contract / result-states.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { utils } from 'tronweb'
import { awaitBalances, enterPin, gotoPath, mainButton, mockAddresses, openScenario } from './helpers'

async function openAmount(page: Page, token?: 'TRX') {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  // Balances load with Home; the amount screen reads them (Max, the fee guard).
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, token ? '/wallet-transfer/TRX' : '/wallet-transfer')
  await expect(page.getByRole('group', { name: 'Amount keypad' })).toBeVisible()
}

async function type(page: Page, digits: string) {
  const pad = page.getByRole('group', { name: 'Amount keypad' })
  for (const d of digits)
    await pad.getByRole('button', { name: d, exact: true }).click()
}

async function goToRecipient(page: Page) {
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
}

test('recipient problems are named exactly: own address, typo, too short', async ({ page }) => {
  await openAmount(page)
  await type(page, '5')
  await goToRecipient(page)
  const input = page.getByTestId('send-to-input')
  const { wallet, contacts: [contact] } = await mockAddresses(page)

  await input.fill(wallet)
  await expect(page.getByText('This is your own address.')).toBeVisible()
  await expect(page.getByText('Valid TRON address')).toHaveCount(0)

  // One character off: the checksum no longer matches.
  const typo = `${contact.slice(0, -1)}${contact.endsWith('a') ? 'b' : 'a'}`
  await input.fill(typo)
  await expect(page.getByText('This address has a typo. Copy it again from the source.')).toBeVisible()

  // A short address only complains once the field is left (or is 34 characters long).
  await input.fill('TXYZ123')
  await input.blur()
  await expect(page.getByText('This isn’t a full TRON address. Copy all of it.')).toBeVisible()
  await input.fill('0xnotanaddress')
  await input.blur()
  await expect(page.getByText('A TRON address starts with T and has 34 characters.')).toBeVisible()

  // Nothing to continue with while the recipient is wrong.
  await expect(mainButton(page)).toHaveAttribute('data-active', 'false')
})

test('more than the balance: Not enough USDT, with a one-tap fix', async ({ page }) => {
  await openAmount(page)
  await type(page, '9999')
  await expect(page.getByRole('alert')).toContainText('Not enough USDT')
  // The client offers the max it can send (fee reserved) instead of a dead end.
  await expect(page.getByRole('button', { name: /Use max 1,250\.75 USDT/ })).toBeVisible()
})

test('low TRX: the fee need is explained and Get TRX deep-links to Exchange', async ({ page }) => {
  await openScenario(page, 'low-trx', 'light')
  await enterPin(page)
  await awaitBalances(page, { USDT: 300 })
  await gotoPath(page, '/wallet-transfer')
  await type(page, '50')

  // 0.4 TRX cannot pay the relay fee: say exactly how much is missing, offer the way out.
  await expect(page.getByRole('alert')).toContainText(/Need .* TRX for the fee \(you have .* TRX\)/)
  await page.getByRole('button', { name: 'Get TRX' }).click()
  await expect(page).toHaveURL(/wallet-exchange\?.*from=USDT.*to=TRX/)
  await expect(page.getByTestId('exchange-review')).toBeVisible()
})

test('TRX to a brand-new address: the activation fee is reserved, and MAX keeps the fee', async ({ page }) => {
  const fresh = utils.accounts.generateAccount().address.base58
  await openAmount(page, 'TRX')
  // The whole balance leaves nothing for the network fee: the client says so and offers the max.
  await type(page, '42.5')
  await expect(page.getByText(/Leave .* TRX for the network fee/)).toBeVisible()
  const fix = page.getByRole('button', { name: /^Send [\d.]+ TRX$/ })
  await expect(fix).toBeVisible()
  await fix.click()
  await expect(page.getByText(/Leave .* TRX for the network fee/)).toHaveCount(0)

  await goToRecipient(page)
  await page.getByTestId('send-to-input').fill(fresh)
  await expect(page.getByText('This address is new on TRON. 1 TRX of the fee activates it.')).toBeVisible()
  await expect(page.getByText('Valid TRON address')).toBeVisible()
})
