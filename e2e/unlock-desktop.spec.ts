/**
 * Desktop unlock (Telegram Desktop): the shared number pad, not a text field,
 * and the physical keyboard types into it (digits, Backspace).
 */
import { expect, test } from '@playwright/test'
import { MOCK_PIN, openScenario } from './helpers'

test('desktop unlock: keypad shown, keyboard digits and Backspace work', async ({ page }) => {
  await openScenario(page, 'funded', 'light', { platform: 'tdesktop' })
  await expect(page.getByRole('group').getByRole('button', { name: '5', exact: true })).toBeVisible()
  await expect(page.locator('input[data-input-otp]')).toHaveCount(0)
  // A wrong last digit, corrected with Backspace before the code completes.
  await page.keyboard.type(MOCK_PIN.slice(0, 5), { delay: 30 })
  await page.keyboard.press('Backspace')
  await page.keyboard.type(MOCK_PIN.slice(4), { delay: 30 })
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
})
