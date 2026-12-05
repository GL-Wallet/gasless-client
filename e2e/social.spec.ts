/**
 * Social payments (flag `socialPayments`), the client-heavy parts: creating a
 * check (a one-time key funded from this device), the claim link parser, the
 * @username directory in Send, and the "find me" opt-in.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, mainButton, mockAddresses, openScenario } from './helpers'

async function openSocial(page: Page, scenario = 'funded') {
  await page.addInitScript(() => localStorage.setItem('flag.socialPayments', '1'))
  // The dev Telegram mock asks for write access with window.confirm: answer it.
  await page.addInitScript(() => {
    window.confirm = () => true
  })
  await openScenario(page, scenario, 'dark')
  await enterPin(page)
  // Balances (and the fee guard) load with Home.
  await awaitBalances(page, { USDT: 1250.75 })
}

test('create a check: the consent gate, the passcode, the link, and it is listed', async ({ page }) => {
  await openSocial(page)
  await gotoPath(page, '/checks/new')
  const pad = page.getByRole('group', { name: 'Check amount' })
  await pad.getByRole('button', { name: '5', exact: true }).click()
  await mainButton(page).click()

  await expect(page.getByTestId('check-review')).toBeVisible()
  // Nobody can create the link without ticking the consent: the money is in the link.
  await expect(mainButton(page)).toHaveText(/Create check for/)
  await expect(mainButton(page)).toHaveAttribute('data-active', 'false')
  await page.getByTestId('check-accept').click()
  await expect(mainButton(page)).toHaveAttribute('data-active', 'true')

  await mainButton(page).click()
  await expect(page).toHaveURL(/passcode-request/)
  await enterPin(page)

  await expect(page.getByTestId('check-created')).toBeVisible({ timeout: 45_000 })
  // The link itself stays in the QR and the Copy button (it is the money).
  await expect(page.getByTestId('check-created')).toContainText('Copy link')

  // The key was saved to CloudStorage before any money moved, and the check is listed.
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.includes(':chk_')))).toBe(true)
  await gotoPath(page, '/checks')
  await expect(page.getByTestId('check-row')).toHaveCount(1)
})

test('claim: the link parser accepts a key and refuses anything else', async ({ page }) => {
  await openSocial(page)
  await gotoPath(page, '/claim')
  const input = page.getByTestId('claim-input')
  await expect(input).toBeVisible()

  await input.fill('https://example.com/not-a-check')
  await expect(page.getByText('This is not a Gasless check link. Copy the whole link again.')).toBeVisible()

  // A raw 64-hex key is the shortest valid form (the link's #k= fragment).
  await input.fill('ab'.repeat(32))
  await expect(page.getByTestId('claim-input-ok')).toBeVisible()
  await expect(page.getByText('This is not a Gasless check link. Copy the whole link again.')).toHaveCount(0)
})

test('send to a @username: the directory resolves it into an address on demand', async ({ page }) => {
  await openSocial(page)
  const { contacts: [alex] } = await mockAddresses(page)
  await gotoPath(page, '/wallet-transfer')
  await page.getByRole('group', { name: 'Amount keypad' }).getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)

  await page.getByTestId('send-to-input').fill('@alex')
  // Found: the row offers the address; nothing is filled until it is accepted.
  await page.getByRole('button', { name: 'Use', exact: true }).click()
  await expect(page.getByText('Valid TRON address')).toBeVisible()
  await expect(page.getByTestId('send-to-input')).toHaveValue(alex)
})

test('find me by username: off by default, and More reflects it', async ({ page }) => {
  await openSocial(page)
  // The row in More carries the current state of the setting.
  await gotoPath(page, '/app-settings')
  await expect(page.getByTestId('settings-findable')).toContainText('Off')
  await page.getByTestId('settings-findable').click()
  await expect(page).toHaveURL(/find-by-username/)

  // Off: the preview says exactly what friends see, and the switch is off.
  await expect(page.getByTestId('findable-preview')).toContainText('Friends see “not found”')
  await expect(page.getByRole('checkbox', { name: 'Find me by username' })).not.toBeChecked()
  // The privacy facts are on the screen before anyone turns it on.
  await expect(page.getByText('Who sees what')).toBeVisible()
})
