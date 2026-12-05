/**
 * Keep-list guards (docs/design/system/KEEP-LIST.md): UX and logic. Cheap checks in mock mode.
 */
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from '../helpers'

test('U1: a later launch shows the cached balance at once (with "Updating…" while it refreshes)', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  // Reload without reset: the stored balance renders before the refresh lands.
  await page.goto('/?scenario=funded&theme=light&panel=0&platform=ios')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible({ timeout: 2000 })
  expect(readFileSync('src/widgets/wallet-home/ui/WalletHome.tsx', 'utf8')).toContain('wallet.balance.updating')
})

test('U2: outcome unknown says "may already be sent", never "Failed"', async ({ page }) => {
  await openScenario(page, 'outcome-unknown', 'light')
  await enterPin(page)
  await page.goto(`/transaction-result/${'ab'.repeat(32)}?status=unknown&kind=transfer&token=USDT`)
  await expect(page.getByText(/may already be sent/i).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /failed/i })).toHaveCount(0)
})

test('U5: analytics load lazily; the app renders when they are blocked', async ({ page }) => {
  const staticAnalytics = /^import\s[^\n]*['"](?:@telegram-apps\/analytics|@\/shared\/lib\/analytics)['"]/m
  for (const f of ['src/app/main.tsx', 'src/app/App.tsx'])
    expect(staticAnalytics.test(readFileSync(f, 'utf8')), `${f} imports analytics statically`).toBe(false)
  await page.route(/analytics|posthog/i, route => route.abort('blockedbyclient'))
  await page.goto('/?scenario=funded&theme=light&panel=0&reset=1&platform=ios')
  await expect(page.getByText(/passcode/i).first()).toBeVisible()
})

test('U7: wallet picker = balance label, always (owner 2026-12-04)', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  // One wallet: still the active wallet's name with a chevron, no pill, no "Total Balance".
  const picker = page.getByTestId('wallet-label-picker')
  await expect(picker).toBeVisible()
  await expect(page.getByText('Total Balance', { exact: true })).toHaveCount(0)
  await expect(picker.locator('svg')).toHaveCount(1)
  // It opens the Wallets sheet with the ways to add one.
  await picker.click()
  await expect(page.getByText('Add or import wallet')).toBeVisible()
  await page.keyboard.press('Escape')
  // Hiding the balance is a tap on the number, not on the label.
  await expect(page.locator('[aria-describedby="balance-hide-hint"]')).toHaveAttribute('aria-pressed', 'false')
  expect(readFileSync('src/pages/(app)/HomePage.tsx', 'utf8')).toMatch(/balanceLabel=\{<WalletLabel \/>\}/)
  expect(readFileSync('src/widgets/home/WalletLabel.tsx', 'utf8')).toContain('WalletSwitcher')
  expect(readFileSync('src/pages/(app)/HomePage.tsx', 'utf8')).not.toContain('WalletManagerDrawer')
})

test('U8: Receive copies the address with a toast and toggles the QR', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'clipboard permission is Chromium-only in Playwright')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  // The address screen ("From another wallet"; the exchange guide has its own Copy and no QR).
  await page.goto('/receive?scenario=funded&panel=0&method=wallet')
  await page.getByRole('button', { name: /copy/i }).first().click()
  await expect(page.getByText(/Address copied|Copied/).first()).toBeVisible()
  // From a wallet the QR starts open.
  await expect(page.getByLabel('QR code of your address')).toBeVisible()
  await page.getByRole('button', { name: 'Hide QR code' }).click()
  await expect(page.getByLabel('QR code of your address')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show QR code' }).click()
  await expect(page.getByLabel('QR code of your address')).toBeVisible()
})

test('U9: the exchange amount takes digits only; typed or pasted letters never show', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await page.goto('/wallet-exchange')
  const amount = page.getByTestId('exchange-pay-amount')
  await expect(amount).toHaveText('0')
  await page.keyboard.type('gfffff', { delay: 20 })
  await expect(amount).toHaveText('0')
  await page.keyboard.type('1g2f.5x', { delay: 20 })
  await expect(amount).toHaveText('12.5')
  // The shared keypad drives the same model.
  await page.getByRole('group', { name: 'Amount keypad' }).getByRole('button', { name: '0', exact: true }).click()
  await expect(amount).toHaveText('12.50')
})

test('Appearance: Light overrides a dark Telegram theme and survives a reload', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)
  await page.locator('[data-tabbar]').getByText('More').click()
  await page.getByRole('button', { name: /Appearance/ }).click()
  await page.locator('[data-appearance=light]').click()
  await expect(page.locator('html')).toHaveClass(/\blight\b/)
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tg-theme-secondary-bg-color').trim())).toBe('#efeff4')
  // Same Telegram theme (dark), no reset: the stored choice wins.
  await page.goto('/?scenario=funded&theme=dark&panel=0&platform=ios')
  await expect(page.locator('html')).toHaveClass(/\blight\b/)
  await enterPin(page)
  await expect(page.locator('html')).toHaveClass(/\blight\b/)
})
