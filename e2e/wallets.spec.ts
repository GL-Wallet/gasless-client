/**
 * Several wallets on one device (spec 015), all client-side: rename, the Home
 * switcher, adding a wallet, switching which one is active (and that it
 * persists), remove + Undo, and the private key reveal.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario } from './helpers'

async function unlock(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  // Balances load with Home; the label and the switch read the wallet store.
  await awaitBalances(page, { USDT: 1250.75 })
}

const walletLabel = (page: Page) => page.getByRole('button', { name: /Main wallet|Wallet \d|Spending/ }).first()

/** Home with no sheet on top (a sheet hides the tab bar and holds the page). */
async function goHome(page: Page) {
  await gotoPath(page, '/')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-tabbar]')).toBeVisible()
}

async function openWallets(page: Page) {
  await gotoPath(page, '/settings/wallet')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('wallets-list')).toBeVisible()
}

async function openFirstWallet(page: Page) {
  await openWallets(page)
  await page.getByTestId('wallets-row').first().click()
  await expect(page.getByTestId('wallet-detail')).toBeVisible()
}

/** The switcher's "Add or import wallet" -> create, which needs no second passcode. */
async function addWallet(page: Page) {
  await gotoPath(page, '/')
  await walletLabel(page).click()
  await expect(page.getByTestId('wallet-switcher')).toBeVisible()
  await page.getByTestId('wallet-add-create').click()
  await expect(page).toHaveURL(/wallet-setup/)
  await page.getByRole('button', { name: 'Create new wallet' }).click()
  await expect(page).toHaveURL(/seed-phrase/)
  await goHome(page)
  await expect.poll(() => page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    return (JSON.parse(localStorage.getItem(key)!).addresses as unknown[]).length
  })).toBe(2)
}

test('rename a wallet from its own page and the new name is used everywhere', async ({ page }) => {
  await unlock(page)
  await openFirstWallet(page)

  await page.getByTestId('wallet-detail-rename').click()
  const input = page.getByTestId('wallet-name-input')
  await input.fill('Spending')
  await page.getByTestId('wallet-rename-save').click()
  await page.keyboard.press('Escape')

  await expect(page.getByTestId('wallet-detail')).toContainText('Spending')
  await gotoPath(page, '/settings/wallet')
  await expect(page.getByTestId('wallets-row').first()).toContainText('Spending')
  await goHome(page)
  await expect(page.getByRole('button', { name: /Spending/ }).first()).toBeVisible()
  expect(await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    return (JSON.parse(localStorage.getItem(key)!).addresses as { name: string }[])[0].name
  })).toBe('Spending')
})

test('add a second wallet: the switcher lists both and remembers the active one', async ({ page }) => {
  await unlock(page)
  await addWallet(page)

  // New wallets get their own name and the switcher lists both, one active.
  const names = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    const box = JSON.parse(localStorage.getItem(key)!) as { addresses: { name: string }[], activeIndex: number }
    return { names: box.addresses.map(a => a.name), activeIndex: box.activeIndex }
  })
  expect(names.names).toHaveLength(2)
  expect(names.names[0]).toBe('Main wallet')
  expect(names.names[1]).not.toBe('Main wallet')
  await page.getByTestId('wallet-label-picker').click()
  await expect(page.getByTestId('wallet-row')).toHaveCount(2)
  await expect(page.getByTestId('wallet-row').nth(names.activeIndex)).toHaveAttribute('aria-current', 'true')

  // Switching to the other one is stored, and a restart reads the same choice.
  const other = names.activeIndex === 0 ? 1 : 0
  await page.getByTestId('wallet-row').nth(other).click()
  await expect(page.getByTestId('wallet-switcher')).toHaveCount(0)
  await page.goto('/?scenario=funded&theme=dark&panel=0')
  await enterPin(page)
  await page.getByTestId('wallet-label-picker').click()
  await expect(page.getByTestId('wallet-row').nth(other)).toHaveAttribute('aria-current', 'true')
})

// Regression guard: the label used to stay on the first wallet when two wallets shared
// an address (a fixed dev mnemonic made "Create new wallet" return the seeded one).
test('the Home label follows the active wallet', async ({ page }) => {
  await unlock(page)
  await addWallet(page)
  const secondName = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    return (JSON.parse(localStorage.getItem(key)!).addresses as { name: string }[])[1].name
  })
  await expect(walletLabel(page)).toContainText(secondName)
})

test('remove a second wallet after confirming it', async ({ page }) => {
  await unlock(page)
  await addWallet(page)

  await openWallets(page)
  await expect(page.getByTestId('wallets-row')).toHaveCount(2)
  await page.getByTestId('wallets-row').first().click()
  await page.getByTestId('wallet-detail-remove').click()
  await expect(page.getByTestId('remove-wallet-modal')).toBeVisible()
  await page.getByTestId('remove-wallet-confirm').click()

  await expect(page.getByTestId('wallets-row')).toHaveCount(1)
  // The removal is undoable and says which wallet went.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  expect(await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    return (JSON.parse(localStorage.getItem(key)!).addresses as unknown[]).length
  })).toBe(1)
})

test('Undo on a removal puts the wallet back', async ({ page }) => {
  await unlock(page)
  await addWallet(page)
  await openWallets(page)
  await page.getByTestId('wallets-row').first().click()
  await page.getByTestId('wallet-detail-remove').click()
  await page.getByTestId('remove-wallet-confirm').click()
  await expect(page.getByTestId('wallets-row')).toHaveCount(1)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByTestId('wallets-row')).toHaveCount(2)
})

test('the private key is not in the page until the user reveals it', async ({ page }) => {
  await unlock(page)
  await openFirstWallet(page)

  await page.getByText('Back up private key').click()
  // The passcode screen may come first (the key is the wallet's own secret).
  if (/passcode-request/.test(page.url()))
    await enterPin(page)
  await expect(page).toHaveURL(/backup-private-key/)
  expect(await page.content()).not.toMatch(/[0-9a-f]{64}/i)

  await page.getByText('Tap to show the private key').click()
  await expect(page.getByText(/^[0-9a-f]{64}$/i)).toBeVisible()
  await page.getByRole('button', { name: 'Hide key' }).click()
  await expect(page.getByText(/^[0-9a-f]{64}$/i)).toHaveCount(0)
})
