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
