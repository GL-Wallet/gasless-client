/**
 * Sign out from More (owner: "Where is logout in settings?"): backup status per
 * wallet, passcode confirm, the not-backed-up guard, and restoring a wallet
 * from the archive sign-out keeps.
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
  // The passcode first: no Sign out button until it is right.
  await expect(sheet.getByTestId('sign-out-confirm')).toHaveCount(0)
  // A wrong code: still no Sign out.
  await typeIn(sheet, '999999')
  await expect(sheet.getByText('Wrong passcode. Try again.')).toBeVisible()
  await expect(sheet.getByTestId('sign-out-confirm')).toHaveCount(0)
  await page.waitForTimeout(800)
  await typeIn(sheet, MOCK_PIN)
  await expect(sheet.getByTestId('sign-out-confirm')).toBeEnabled()
  await sheet.getByTestId('sign-out-confirm').click()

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

test('a wallet not backed up: "Back up first", and "Sign out anyway" needs the passcode AND the checkbox', async ({ page }, info) => {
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
  await shot(page, `${info.project.name}-dark-signout-2-risk`)
  await sheet.getByTestId('sign-out-anyway').click()
  await expect(sheet.getByTestId('sign-out-confirm')).toHaveCount(0)
  await typeIn(sheet, MOCK_PIN)
  // Passcode alone is not enough.
  await expect(sheet.getByTestId('sign-out-confirm')).toBeDisabled()
  await shot(page, `${info.project.name}-dark-signout-4-anyway`)
  await sheet.locator('label').filter({ hasText: 'I saved my recovery phrases' }).click()
  await expect(sheet.getByTestId('sign-out-confirm')).toBeEnabled()
  // Nothing was deleted so far; take the safe way instead.
  expect(await storageKeys(page)).toContain('wallet-storage')
  await page.getByTestId('sheet-close').click()
  await page.getByTestId('more-sign-out').click()
  await page.getByTestId('sign-out-backup-first').click()
  await expect(page).toHaveURL(/seed-phrase/)
  expect(await storageKeys(page)).toContain('wallet-storage')
})
