/**
 * Owner (Telegram Desktop): "no autofocus when I enter the passcode etc."
 * Desktop platforms take typing on open with no click: the passcode, the Send
 * amount, the address step. Mobile never focuses an input (no keyboard jump).
 */
import { expect, test } from '@playwright/test'
import { MOCK_PIN, enterPin, openScenario } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'focus behaviour: one engine is enough')

test('desktop: passcode, Send amount and address take typing with no click', async ({ page }) => {
  await openScenario(page, 'funded', 'light', { platform: 'tdesktop' })
  const anchor = page.locator('[data-keypad-hidden]')
  await expect(anchor).toBeFocused()
  await page.keyboard.type(MOCK_PIN, { delay: 30 })
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()

  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await expect(page).toHaveURL(/wallet-transfer/)
  await expect(page.locator('[data-keypad-hidden]')).toBeFocused()
  await page.keyboard.type('5')
  await expect(page.getByLabel(/Amount: 5 USDT/)).toBeVisible()

  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/step=to/)
  await expect(page.getByTestId('send-to-input')).toBeFocused()
})

test('mobile: nothing is focused on open (no OS keyboard)', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await page.getByRole('group', { name: 'Amount keypad' }).getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  await expect(page.getByTestId('send-to-input')).not.toBeFocused()
})
