/**
 * Forensic #1/#12 (owner video 2026-12-05): on the recipient step the primary action
 * was absent at first, then appeared inside the content — above "Valid TRON address"
 * and the recipient card — instead of staying in the bottom band. A fixed-height page
 * (minHeight = the keypad screen) was the cause: once the status line landed, the
 * action was pushed to wherever the content ended.
 *
 * These assertions are layout facts, not screenshots: the action's bottom edge sits in
 * the bottom band of the viewport, and validating the address moves it by < 8 px.
 */
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'layout: one engine is enough')

test('recipient step: the primary action stays in the bottom band when validation lands', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openScenario(page, 'funded', 'light')
  await enterPin(page)

  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await expect(page).toHaveURL(/wallet-transfer/)
  await page.getByRole('group').getByRole('button', { name: '1', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)

  // Before: no recipient yet, the action waits at the bottom.
  const cta = page.getByRole('button', { name: 'Continue', exact: true }).last()
  await expect(cta).toBeVisible()
  const before = (await cta.boundingBox())!
  expect(before.y + before.height).toBeGreaterThan(844 - 96)

  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[1])
  await page.locator('input').first().fill(to)
  await expect(page.getByText('Valid TRON address')).toBeVisible()

  // After: the status line and the recipient card are on screen, the action has not moved.
  await expect(cta).toBeEnabled()
  const after = (await cta.boundingBox())!
  expect(after.y + after.height).toBeGreaterThan(844 - 96)
  expect(Math.abs((after.y + after.height) - (before.y + before.height))).toBeLessThan(8)
})
