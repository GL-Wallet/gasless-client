/**
 * Sign out from More (owner: "Where is logout in settings?"): backup status per
 * wallet in a sheet, then the app's full-page passcode screen ("Confirm sign
 * out"), the not-backed-up guard (checkbox in the sheet), Back cancels, and
 * restoring a wallet from the archive sign-out keeps.
 */
import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import CryptoJS from 'crypto-js'
import { enterPin, MOCK_PIN, openScenario, shot } from './helpers'

async function go(page: Page, path: string) {
  await page.evaluate((p) => {
    history.pushState({}, '', p)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

async function typeIn(scope: Locator, digits: string) {
  const pad = scope.locator('.grid.grid-cols-3').first()
  for (const d of digits)
    await pad.getByRole('button', { name: d, exact: true }).click()
}

const tgBack = (page: Page) => page.evaluate(() => (window as unknown as { Telegram: { WebView: { receiveEvent: (e: string) => void } } }).Telegram.WebView.receiveEvent('back_button_pressed'))

const storageKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('tma-mock-cloud:mock:funded:')).map(k => k.split(':').pop()!))

test('sign out with a backed-up wallet → welcome; then restore it from the archive with its old passcode', async ({ page }, info) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page).not.toHaveURL(/passcode-/)
  await go(page, '/app-settings')
  await page.getByTestId('more-sign-out').click()
  const sheet = page.getByTestId('sign-out-sheet')
  await expect(sheet.getByTestId('sign-out-status-backed-up')).toHaveCount(1)
  await expect(sheet.getByTestId('sign-out-status-not-backed-up')).toHaveCount(0)
  await shot(page, `${info.project.name}-dark-signout-1-review`)
  await sheet.getByTestId('sign-out-continue').click()
  // The full-page passcode screen (not the sheet), with the sign-out context.
  await expect(page).toHaveURL(/passcode-request/)
  await expect(page.getByTestId('sign-out-sheet')).toHaveCount(0)
  await expect(page.getByText('Confirm sign out')).toBeVisible()
  await expect(page.getByText('This removes all wallets from this device')).toBeVisible()
  await shot(page, `${info.project.name}-dark-signout-2-passcode`)
  // A wrong code: nothing happens.
  await typeIn(page.locator('body'), '999999')
  await expect(page.getByText('Wrong passcode. Try again.')).toBeVisible()
  expect(await storageKeys(page)).toContain('passcode-storage')
  await page.waitForTimeout(800)
  await typeIn(page.locator('body'), MOCK_PIN)

  // The welcome screen, with the restore entry (the phrase was archived first).
  await expect(page.getByRole('button', { name: 'Create new wallet' })).toBeVisible()
  const keys = await storageKeys(page)
  // The list is empty (the reset store writes an empty list); the phrase lives on in its archive.
  const list = await page.evaluate(() => {
    const k = Object.keys(localStorage).find(x => x.endsWith(':wallet-storage'))
    return k ? JSON.parse(localStorage.getItem(k)!).addresses.length : 0
  })
  expect(list).toBe(0)
  expect(keys).not.toContain('passcode-storage')
  expect(keys.some(k => k.startsWith('wallet-archive_'))).toBe(true)

  await page.getByRole('button', { name: 'Restore a previous wallet' }).click()
  const restore = page.getByTestId('restore-archived-sheet')
  await expect(restore).toBeVisible()
  await shot(page, `${info.project.name}-dark-signout-3-restore`)
  await typeIn(restore, '999999')
  await expect(restore.getByText(/doesn’t open this wallet/)).toBeVisible()
  // The wrong code clears after its shake; then the right one.
  await expect(restore.locator('.grid.grid-cols-3').first()).toBeVisible()
  await page.waitForTimeout(900)
  await typeIn(restore, MOCK_PIN)
  await expect(restore).toHaveCount(0, { timeout: 15_000 })
  await expect(page).not.toHaveURL(/wallet-setup|passcode-/)
  const after = await page.evaluate(() => {
    const find = (s: string) => localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith(s))!)!
    return { hash: JSON.parse(find(':passcode-storage')), blob: JSON.parse(find(':wallet-storage')).addresses[0].encryptedMnemonic as string }
  })
  expect(after.hash).toBe(CryptoJS.MD5(MOCK_PIN).toString())
  expect(CryptoJS.AES.decrypt(after.blob, MOCK_PIN).toString(CryptoJS.enc.Utf8)).toMatch(/^[a-z]+( [a-z]+){11}$/)
})

test('a wallet not backed up: "Back up first"; "Sign out anyway" needs the checkbox, then the passcode page', async ({ page }, info) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await go(page, '/settings/wallet')
  await page.getByTestId('wallets-create').click()
  await expect(page).toHaveURL(/seed-phrase/)
  await go(page, '/app-settings')
  await page.getByTestId('more-sign-out').click()
  const sheet = page.getByTestId('sign-out-sheet')
  await expect(sheet.getByTestId('sign-out-status-not-backed-up')).toHaveCount(1)
  await expect(sheet.getByTestId('sign-out-backup-first')).toBeVisible()
  // Not without the checkbox.
  await expect(sheet.getByTestId('sign-out-anyway')).toBeDisabled()
  await shot(page, `${info.project.name}-dark-signout-4-risk`)
  await sheet.locator('label').filter({ hasText: 'I saved my recovery phrases' }).click()
  await expect(sheet.getByTestId('sign-out-anyway')).toBeEnabled()
  // Nothing was deleted so far; take the safe way instead.
  expect(await storageKeys(page)).toContain('wallet-storage')
  await page.getByTestId('sheet-close').click()
  await page.getByTestId('more-sign-out').click()
  // Each opening starts unticked.
  await expect(page.getByTestId('sign-out-anyway')).toBeDisabled()
  await page.getByTestId('sign-out-backup-first').click()
  await expect(page).toHaveURL(/seed-phrase/)
  expect(await storageKeys(page)).toContain('wallet-storage')
})

// Where Back lands (More) is the passcode screen's own Back handling (AuthProvider);
// here: Back leaves the passcode page and signs nothing out.
test('Back on the sign-out passcode page: nothing changed', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await go(page, '/app-settings')
  // The encrypted phrases and the passcode hash (balances refresh meanwhile).
  const vault = () => page.evaluate(() => {
    const get = (k: string) => localStorage.getItem(`tma-mock-cloud:mock:funded:${k}`)
    const list = get('wallet-storage')
    return [list && (JSON.parse(list).addresses as Array<{ encryptedMnemonic?: string }>).map(w => w.encryptedMnemonic).join(','), get('passcode-storage')]
  })
  const before = await vault()
  expect(before.every(Boolean)).toBe(true)
  await page.getByTestId('more-sign-out').click()
  await page.getByTestId('sign-out-continue').click()
  await expect(page).toHaveURL(/passcode-request/)
  await tgBack(page)
  await expect(page).not.toHaveURL(/passcode-/)
  await page.waitForTimeout(500)
  expect(await vault()).toEqual(before)
  await expect(page.getByRole('button', { name: 'Create new wallet' })).toHaveCount(0)
  // Reaching the passcode page again some other way and entering the passcode
  // never finishes that abandoned sign-out (nor shows its title).
  await go(page, '/passcode-request')
  await expect(page.getByText('Confirm sign out')).toHaveCount(0)
  await enterPin(page)
  await page.waitForTimeout(1000)
  expect(await vault()).toEqual(before)
  await expect(page.getByRole('button', { name: 'Create new wallet' })).toHaveCount(0)
})
