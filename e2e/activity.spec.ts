/**
 * Activity tab (WALT-SYSTEM 12): infinite scroll over paged history, filters
 * that scroll with the list (nothing sticks), the inline Retry for a failed page, and the detail sheet states.
 * Mock mode pages TronGrid trc20 history 20 rows at a time (36 rows: 2 pages).
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

const rows = (page: Page) => page.getByTestId('activity-list').getByRole('button')
const scrollToEnd = (page: Page) => page.evaluate(() => document.getElementById('root')!.scrollTo(0, 1e6))

async function openActivity(page: Page, scenario = 'funded', extra: Record<string, string> = {}) {
  await openScenario(page, scenario, 'dark', extra)
  await enterPin(page)
  await page.locator('[data-tabbar]').getByText('Activity').click()
  await expect(rows(page).first()).toBeVisible()
}

test('infinite scroll: scrolling to the end loads page 2, then "That\'s all"', async ({ page }) => {
  await openActivity(page)
  const first = await rows(page).count()
  await expect(page.getByTestId('activity-end')).toHaveCount(0)
  await scrollToEnd(page)
  await expect.poll(async () => rows(page).count()).toBeGreaterThan(first)
  // The oldest mock row is ~70 days old: it only exists on page 2.
  await scrollToEnd(page)
  await expect(page.getByTestId('activity-end')).toBeVisible()
  await expect(page.getByRole('button', { name: /Show older/ })).toHaveCount(0)
})

test('a failed page shows "Couldn\'t load more" with Retry, and never retries on its own', async ({ page }) => {
  await openActivity(page)
  const setFail = (on: boolean) => page.evaluate((v) => {
    window.__GASLESS_MOCK__!.toggles.failOlderPages = v
  }, on)
  await setFail(true)
  await scrollToEnd(page)
  await expect(page.getByTestId('activity-load-error')).toBeVisible({ timeout: 15_000 })
  // No loop: the error row stays, no skeleton comes back on its own.
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('activity-loading-more')).toHaveCount(0)
  await expect(page.getByTestId('activity-load-error')).toBeVisible()
  await setFail(false)
  const before = await rows(page).count()
  await page.getByTestId('activity-load-error').getByRole('button', { name: 'Try again' }).click()
  await expect.poll(async () => rows(page).count()).toBeGreaterThan(before)
})

test('nothing sticks: the filters and the summary scroll away with the list', async ({ page }) => {
  await openActivity(page)
  // The month summary exists (GLASS-AND-LIFE §C) but scrolls with the content: it is not a
  // sticky header. This test used to assert it was absent, which encoded the pre-spec state.
  await expect(page.getByTestId('activity-summary')).toBeVisible()
  const bar = page.getByTestId('activity-bar')
  await expect(bar.getByText('Sent', { exact: true })).toBeInViewport()
  await page.evaluate(() => document.getElementById('root')!.scrollBy(0, 800))
  await expect(bar.getByText('Sent', { exact: true })).not.toBeInViewport()
  await expect(bar).not.toHaveAttribute('data-stuck')
  await expect(page.getByTestId('activity-summary')).not.toBeInViewport()
})

test('detail sheet: outcome unknown is never "Failed"; compact actions, no receipt until confirmed', async ({ page }) => {
  await openActivity(page, 'outcome-unknown')
  await page.getByTestId('activity-list').getByRole('button', { name: /^Sent/ }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByTestId('tx-timeline')).toBeVisible()
  await expect(sheet.locator('[data-tx-state="pending"]')).toBeVisible()
  await expect(sheet.getByText(/failed/i)).toHaveCount(0)
  const actions = sheet.getByTestId('tx-detail-actions')
  await expect(actions.getByRole('button', { name: 'Send again' })).toBeVisible()
  await expect(actions.getByRole('button', { name: 'Tronscan' })).toBeVisible()
  // "I sent …" is only shared for a confirmed transfer: absent or disabled while pending.
  await expect(actions.getByRole('button', { name: 'Share' }).and(page.locator(':enabled'))).toHaveCount(0)
  // No full-width pills in this sheet.
  await expect(sheet.getByTestId('sheet-actions')).toHaveCount(0)
})

test('detail sheet: an old confirmed transfer shows Share from the first frame', async ({ page }) => {
  await openActivity(page)
  await page.getByTestId('activity-list').getByRole('button', { name: /^Received/ }).nth(1).click()
  const share = page.getByRole('dialog').getByTestId('tx-detail-actions').getByRole('button', { name: 'Share' })
  await expect(share).toBeEnabled({ timeout: 1000 })
})

test('the scroll position survives leaving the tab and coming back', async ({ page }) => {
  await openActivity(page)
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 1500))
  await page.waitForTimeout(300)
  await page.locator('[data-tabbar]').getByText('Wallet').click()
  await expect(page).toHaveURL(/\/$|\/home/)
  await page.locator('[data-tabbar]').getByText('Activity').click()
  await expect.poll(() => page.evaluate(() => document.getElementById('root')!.scrollTop)).toBeGreaterThan(1400)
})

/**
 * Sent payment requests (work item 3): the section sits above the list, reads as a
 * section of Activity (All/Sent only, never under a filter or a search), and a row
 * opens the request card. Mock: 4 requests, one open and two expired.
 */
test('sent payment requests: the section lists them, hides under a filter, and a row opens the card', async ({ page }) => {
  // The social screens are behind the socialPayments flag (off by default, also in mock).
  await openActivity(page)

  const section = page.getByTestId('activity-sent-requests')
  await expect(section).toBeVisible()
  await expect(section.getByText('Payment requests')).toBeVisible()
  const requestRows = section.getByTestId('sent-request-row')
  await expect(requestRows).toHaveCount(4)
  await expect(requestRows.first()).toContainText('25.5 USDT')
  await expect(requestRows.first()).toContainText('Dinner on Friday')
  await expect(section.getByText('Any amount')).toHaveCount(1)
  await expect(section.getByText('Expired', { exact: true })).toHaveCount(2)

  // Not a filter result: it steps aside for a filter (it would be noise above the rows).
  const bar = page.getByTestId('activity-bar')
  await bar.getByText('Received', { exact: true }).click()
  await expect(section).toHaveCount(0)
  await bar.getByText('Sent', { exact: true }).click()
  await expect(section).toBeVisible()

  await requestRows.first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByTestId('sent-request-sheet')).toBeVisible()
  await expect(sheet.getByText('Dinner on Friday')).toBeVisible()
  await expect(sheet.getByText('Valid until')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Share to chat' })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Copy link' })).toBeVisible()
})
