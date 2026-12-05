/**
 * Social payments (flag `socialPayments`), the client-heavy parts: the
 * @username directory in Send, and the "find me" opt-in.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, mockAddresses, openScenario } from './helpers'

async function openSocial(page: Page, scenario = 'funded') {
  // The dev Telegram mock asks for write access with window.confirm: answer it.
  await page.addInitScript(() => {
    window.confirm = () => true
  })
  await openScenario(page, scenario, 'dark')
  await enterPin(page)
  // Balances (and the fee guard) load with Home.
  await awaitBalances(page, { USDT: 1250.75 })
}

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

test('find me by username: the exposure must be read before the switch can publish', async ({ page }) => {
  await openSocial(page)
  await gotoPath(page, '/find-by-username')

  // Who sees what is on the screen first: all three exposure lines.
  await expect(page.getByText('Who sees what')).toBeVisible()
  await expect(page.getByText('Anyone who knows your @username can see this wallet address and its public TRON history.')).toBeVisible()
  await expect(page.getByText('Only this wallet is linked. Other wallets in Gasless stay private.')).toBeVisible()
  await expect(page.getByText('Turn it off any time. Lookups stop right away.')).toBeVisible()

  // The acknowledgement sits above the switch, and the switch cannot publish
  // until it is tapped: turning a username on is not a single tap (task 1.1).
  const ack = page.getByTestId('findable-ack')
  const toggle = page.getByRole('checkbox', { name: 'Find me by username' })
  await expect(ack).toBeVisible()
  await expect(toggle).toBeDisabled()
  const [ackBox, toggleBox] = await Promise.all([ack.boundingBox(), page.getByTestId('findable-toggle').boundingBox()])
  expect(ackBox!.y).toBeLessThan(toggleBox!.y)

  // I understand: the switch unlocks, and the banner goes.
  await ack.click()
  await expect(toggle).toBeEnabled()
  await expect(ack).toHaveCount(0)

  // A later visit shows the exposure and the acknowledgement again (not stored).
  await gotoPath(page, '/wallet')
  await gotoPath(page, '/find-by-username')
  await expect(page.getByTestId('findable-ack')).toBeVisible()
  await expect(toggle).toBeDisabled()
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
