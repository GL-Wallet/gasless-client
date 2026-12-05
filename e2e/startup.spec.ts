/**
 * Startup failures (`src/app/_loaders`): damaged wallet data must never look like
 * a normal start, must never be overwritten (it can hold the only copy of an
 * encrypted phrase) and must not offer a Retry that can only fail again.
 */
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test('damaged wallet data: a clear screen, nothing deleted, no Retry loop', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)

  // Corrupt the stored list the way a bad write would, then restart (no reset).
  const damaged = '{not json'
  await page.evaluate((value) => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    localStorage.setItem(key, value)
  }, damaged)
  await page.goto('/?scenario=funded&theme=dark&panel=0')

  await expect(page.getByText('Could not start the app').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Your saved wallet data is damaged', { exact: false })).toBeVisible()
  // Retry would read the same bytes: the screen offers support details instead.
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)

  // Nothing was deleted or rewritten: the value is exactly as it was.
  expect(await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    return localStorage.getItem(key)
  })).toBe(damaged)
})
