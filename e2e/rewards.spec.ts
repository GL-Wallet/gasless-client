/**
 * Rewards tab, adaptive (owner 2026-12-04): a new referrer sees the explanation;
 * an active one sees the rewards first, the top friends, and All friends.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

async function openRewards(page: Page, scenario: string) {
  await openScenario(page, scenario, 'light')
  await enterPin(page)
  await page.locator('[data-tabbar] [role=listitem]').filter({ hasText: 'Rewards' }).click()
}

/** Nothing ends under the floating tab bar once the page is scrolled to the bottom. */
async function expectClearOfTabBar(page: Page, testId: string) {
  const last = page.getByTestId(testId)
  await last.scrollIntoViewIfNeeded()
  await page.mouse.move(195, 400)
  await page.mouse.wheel(0, 5000)
  await page.waitForTimeout(400)
  const bar = await page.locator('[data-tabbar] [role=list]').boundingBox()
  const box = await last.boundingBox()
  expect(bar && box && box.y + box.height <= bar.y).toBe(true)
}

test('new referrer: the hero, how it works, no claim card', async ({ page }) => {
  await openRewards(page, 'empty')
  await expect(page.locator('[data-rewards-layout=new]')).toBeVisible()
  await expect(page.getByRole('heading', { name: /friends' fees/ })).toBeVisible()
  await expect(page.getByText('How it works')).toBeVisible()
  await expect(page.getByTestId('rewards-claim-card')).toHaveCount(0)
})

test('active referrer: rewards first, claim rolls to 0, how it works in a sheet', async ({ page }) => {
  await openRewards(page, 'funded')
  await expect(page.locator('[data-rewards-layout=active]')).toBeVisible()
  await expect(page.getByTestId('rewards-claim-amount')).toHaveAttribute('data-value', '8.3')
  await expect(page.getByTestId('rewards-tile-invited')).toHaveAttribute('data-value', '130')
  // The claim hero replaces the invite hero; the explanation is folded away.
  await expect(page.getByText('How it works')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /friends' fees/ })).toHaveCount(0)
  // At most 5 friends inline, the rest behind See all.
  await expect(page.getByTestId('rewards-friends').getByText(/Earned you/)).toHaveCount(5)
  await expectClearOfTabBar(page, 'rewards-how')

  await page.getByTestId('rewards-how').click()
  await expect(page.getByTestId('rewards-how-sheet')).toBeVisible()
  await expect(page.getByTestId('rewards-how-sheet').getByText('How it works')).toBeVisible()
  await page.getByTestId('sheet-close').click()
  await expect(page.getByTestId('rewards-how-sheet')).toHaveCount(0)

  await page.getByTestId('rewards-claim').click()
  await expect(page.getByText('8.3 TRX sent to this wallet').first()).toBeVisible()
  // Nothing left to claim: back to the invite hero, with the progress to the server minimum.
  await expect(page.getByTestId('rewards-claim-card')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /friends' fees/ })).toBeVisible()
  await expect(page.getByTestId('rewards-progress')).toContainText('0 of 5 TRX')
})

test('below the minimum: the invite hero and the progress line, no claim hero', async ({ page }) => {
  await openScenario(page, 'funded', 'light', { reward: '3.2' })
  await enterPin(page)
  await page.locator('[data-tabbar] [role=listitem]').filter({ hasText: 'Rewards' }).click()
  await expect(page.locator('[data-rewards-layout=active]')).toBeVisible()
  await expect(page.getByTestId('rewards-claim-card')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /friends' fees/ })).toBeVisible()
  await expect(page.getByTestId('rewards-progress')).toHaveText('3.2 of 5 TRX to your first claim')
})

test('All friends: search, filter, and scrolling loads more rows', async ({ page }) => {
  await openRewards(page, 'funded')
  await page.getByTestId('rewards-friends-all').click()
  await expect(page).toHaveURL(/\/referral\/friends/)
  await expect(page.getByTestId('friends-joined')).toHaveAttribute('data-value', '130')
  const rows = page.getByTestId('friends-list').getByText(/^Joined /)
  await expect(rows).toHaveCount(30)
  // Scrolling to the end mounts the next 30.
  await page.getByTestId('friends-more').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(60)

  await page.getByTestId('friends-search').fill('@carol4')
  await expect(rows).toHaveCount(1)
  await expect(page.getByTestId('friends-list').getByText('@carol4')).toBeVisible()

  await page.getByTestId('friends-search').fill('zzz')
  await expect(page.getByText('No friends found')).toBeVisible()
  await page.getByTestId('friends-reset').click()
  await page.getByRole('tab', { name: 'Inactive' }).click()
  await expect(page.getByTestId('friend-nudge').first()).toBeVisible()
})
