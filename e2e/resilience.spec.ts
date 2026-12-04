/** Offline banner (fix/core-infra): a dead API and a lost connection both say so. */
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test('API unreachable: the banner says so', async ({ page }) => {
  await openScenario(page, 'errors-network', 'light')
  await expect(page.getByTestId('offline-banner')).toContainText('Can’t reach Gasless')
})

test('device offline: the banner shows, and leaves when back online', async ({ page, context }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  await expect(page.getByTestId('offline-banner')).toHaveCount(0)
  await context.setOffline(true)
  await expect(page.getByTestId('offline-banner')).toContainText('No internet connection')
  await context.setOffline(false)
  await expect(page.getByTestId('offline-banner')).toHaveCount(0)
})

test('initData expired (403 UNAUTHORIZED): one "reopen from the bot" screen, no retry loop', async ({ page }) => {
  const refusals = () => page.evaluate(() => (window as unknown as { __mockAuthRefusals?: number }).__mockAuthRefusals ?? 0)
  await openScenario(page, 'funded', 'light', { fail: 'SESSION_EXPIRED' })
  await expect(page.getByTestId('session-expired')).toContainText('Session expired')
  await expect(page.getByTestId('session-expired')).toContainText('Reopen Gasless from the bot')
  await expect(page.getByRole('button', { name: 'Close Gasless' })).toBeVisible()
  // The first refusals land (startup reads, the reachability check); then nothing
  // reaches the server any more: no retry loop.
  await page.waitForTimeout(4000)
  const settled = await refusals()
  expect(settled).toBeLessThanOrEqual(3)
  await page.waitForTimeout(6000)
  expect(await refusals()).toBe(settled)
})
