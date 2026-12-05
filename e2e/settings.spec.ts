/**
 * More tab and its sub-pages: the values it shows, and the client-only
 * preferences (language, appearance, currency) that must survive a restart.
 * Notifications lives here too: the opt-in runs entirely in the client
 * (Telegram dialog -> ownership signature -> POST).
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario, openTab } from './helpers'

async function openMore(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  // Balances load with Home (the currency page previews them).
  await awaitBalances(page, { USDT: 1250.75 })
  await openTab(page, 'More')
  await expect(page.getByText('General settings')).toBeVisible()
}

/** A More row by its label (the whole row is the button). */
const row = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^${label}`) })

test('More shows the groups and the active wallet values', async ({ page }) => {
  await openMore(page)
  await expect(page.getByText('General settings')).toBeVisible()
  // The current values are the rows' trailing text.
  await expect(row(page, 'Currency')).toContainText('USD')
  await expect(row(page, 'Language')).toContainText('English')
  await expect(row(page, 'Wallets')).toContainText('Main wallet')
  await expect(row(page, 'Payroll and batch transfers')).toBeVisible()
  await expect(row(page, 'Recovery phrase')).toBeVisible()
})

test('language: Ukrainian applies at once and is remembered after a restart', async ({ page }) => {
  await openMore(page)
  await row(page, 'Language').click()
  await expect(page).toHaveURL(/settings\/language/)
  await expect(page.getByRole('button', { name: /English/ })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: /Українська/ }).click()
  await expect(page.getByRole('button', { name: /Українська/ })).toHaveAttribute('aria-pressed', 'true')
  // The page itself is translated (section header "Мова").
  await expect(page.getByText('Мова').first()).toBeVisible()
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':settings-storage'))!
    return JSON.parse(localStorage.getItem(key)!) as { language?: string }
  })
  expect(stored.language).toBe('uk')

  // Restart: the same language comes back from storage.
  await page.goto('/?scenario=funded&theme=dark&panel=0')
  await enterPin(page)
  await page.locator('[data-tabbar] [role=listitem]').last().click()
  await expect(page.getByRole('button', { name: /Мова/ })).toContainText('Українська')
})

test('currency page: USD is the only currency and the preview uses it', async ({ page }) => {
  await openMore(page)
  await row(page, 'Currency').click()
  await expect(page).toHaveURL(/settings\/currency/)
  await expect(page.getByText('US dollar').first()).toBeVisible()
  await expect(page.getByText('Balances show in US dollars', { exact: false })).toBeVisible()
  // The preview is the user's own balance, in both formats.
  await expect(page.getByText('Tether USD')).toBeVisible()
  await expect(page.getByText('$1,250.75')).toBeVisible()
})

test('appearance: Dark applies at once and survives a restart', async ({ page }) => {
  await openMore(page)
  await row(page, 'Appearance').click()
  await page.getByText('Dark', { exact: true }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  expect(await page.evaluate(() => localStorage.getItem('gasless-appearance'))).toBe('dark')

  await page.goto('/?scenario=funded&theme=light&panel=0')
  await enterPin(page)
  await expect(page.locator('html')).toHaveClass(/dark/)
})

test('notifications: the page states the opt-in honestly', async ({ page }) => {
  await openMore(page)
  await row(page, 'Notifications').click()
  await expect(page).toHaveURL(/settings\/notifications/)
  // Off: the promise. On (stored from an earlier session): the fact.
  await expect(page.getByText(/Know when money lands|Notifications are on/)).toBeVisible()
  const toggle = page.getByRole('checkbox', { name: 'Transfers' })
  await expect(toggle).toBeVisible()
  // Either this client can ask (the switch is live) or it says where to turn them on.
  if (await toggle.isEnabled())
    await expect(page.getByText('The bot sends these messages in your Telegram chat with Gasless.')).toBeVisible()
  else
    await expect(page.getByText(/Open Gasless in the Telegram app/)).toBeVisible()
})

test('security: change passcode opens the update flow; biometrics is read-only here', async ({ page }) => {
  await openMore(page)
  await row(page, 'Passcode & biometrics').click()
  await expect(page).toHaveURL(/settings\/security/)
  await expect(page.getByText('Change passcode')).toBeVisible()
  // This browser reports no biometrics: the row is read-only and says why.
  await expect(page.locator('.walt-cell--disabled')).toContainText('Use biometrics')
  await expect(page.getByText(/Biometrics isn't available/)).toBeVisible()

  await page.getByText('Change passcode').click()
  await expect(page).toHaveURL(/passcode-update/)
  await expect(page.locator('.grid.grid-cols-3').first()).toBeVisible()
})

test('recovery phrase: passcode once, then the 12 words, then Home', async ({ page }) => {
  await openMore(page)
  await row(page, 'Recovery phrase').click()
  await expect(page).toHaveURL(/passcode-request/)
  await enterPin(page)
  await expect(page).toHaveURL(/backup-mnemonic/)
  await page.getByRole('button', { name: 'Tap to reveal' }).click()
  const words = page.getByRole('listitem')
  await expect(words).toHaveCount(12)
  await expect(words.first()).toContainText('abandon')
  await expect(words.last()).toContainText('about')
  await page.getByRole('button', { name: 'Back to Home' }).click()
  await expect(page).toHaveURL(/\/$|\/\?/)
})

test('the recovery phrase screen is reachable straight from a deep link after unlock', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await gotoPath(page, '/backup-mnemonic')
  await page.getByRole('button', { name: 'Tap to reveal' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(12)
})
