/**
 * U13 "Back everywhere" (docs/design/KEEP-LIST.md): every non-root screen shows
 * Telegram's BackButton and Back lands on the screen the user came from. Back
 * on the passcode setup / request cancels the pending authenticate(): nothing
 * stored, the screen that asked comes back. Driven by the mock's
 * back_button_pressed (window.__GASLESS_PRESS_BACK__).
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, MOCK_PIN, openScenario } from '../helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'navigation logic: one engine is enough')

async function tgBack(page: Page) {
  await page.evaluate(() => window.__GASLESS_PRESS_BACK__!())
}

/** Telegram's BackButton as the mock saw it (never set up = hidden). */
async function expectBack(page: Page, visible: boolean) {
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.tgBack === '1')).toBe(visible)
}

async function typeNewPasscode(page: Page) {
  await page.getByRole('button', { name: 'Set passcode' }).click()
  await expect(page.getByText('Create a passcode')).toBeVisible()
  await page.keyboard.type(MOCK_PIN, { delay: 40 })
  await expect(page.getByText('Repeat the passcode')).toBeVisible()
  await page.keyboard.type(MOCK_PIN, { delay: 40 })
}

const welcome = (page: Page) => page.getByRole('button', { name: 'Create new wallet' })

/** The passcode hash and wallets the mock keeps in CloudStorage (localStorage). */
async function stored(page: Page) {
  return page.evaluate(() => Object.keys(localStorage).filter(k => /passcode|wallet/i.test(k) && localStorage.getItem(k)).sort())
}

test('U13 first run: create → passcode setup → Back returns to the welcome, nothing stored; again works', async ({ page }) => {
  await openScenario(page, 'new-user', 'dark')
  await expect(welcome(page)).toBeVisible()
  await expectBack(page, false)
  const before = await stored(page)

  await welcome(page).click()
  await expect(page).toHaveURL(/passcode-setup/)
  await expectBack(page, true)
  // Back from the intro step.
  await tgBack(page)
  await expect(welcome(page)).toBeVisible()
  await expect(page).not.toHaveURL(/passcode/)
  await expectBack(page, false)

  // Back from the keypad, half-way through the confirm step.
  await welcome(page).click()
  await page.getByRole('button', { name: 'Set passcode' }).click()
  await expect(page.getByText('Create a passcode')).toBeVisible()
  await page.keyboard.type(MOCK_PIN, { delay: 40 })
  await expect(page.getByText('Repeat the passcode')).toBeVisible()
  await page.keyboard.type('11', { delay: 40 })
  await tgBack(page)
  await expect(welcome(page)).toBeVisible()
  expect(await stored(page)).toEqual(before)

  // Forward again completes.
  await welcome(page).click()
  await typeNewPasscode(page)
  await expect(page).toHaveURL(/seed-phrase/)
  expect(await stored(page)).not.toEqual(before)
  await expectBack(page, true)

  // The phrase steps walk back: confirmation → phrase.
  await page.getByRole('button', { name: 'Tap to reveal' }).click()
  await page.getByRole('button', { name: 'I wrote it down' }).click()
  await expect(page.getByText('Check your recovery phrase')).toBeVisible()
  await expectBack(page, true)
  await tgBack(page)
  await expect(page).toHaveURL(/\/seed-phrase(\?|$)/)
  // The wallet exists now: Back leaves setup for Home (never a second create).
  await tgBack(page)
  await expect(page).toHaveURL(/localhost:\d+\/(\?.*)?$/)
  await expectBack(page, false)
})

test('U13 first run: import → passcode setup → Back to the welcome; import form → Back to the welcome', async ({ page }) => {
  await openScenario(page, 'new-user', 'dark')
  const haveWallet = page.getByRole('button', { name: 'I already have a wallet' })
  await expect(haveWallet).toBeVisible()
  const before = await stored(page)

  await haveWallet.click()
  await expect(page).toHaveURL(/passcode-setup/)
  await tgBack(page)
  await expect(haveWallet).toBeVisible()
  expect(await stored(page)).toEqual(before)

  await haveWallet.click()
  await typeNewPasscode(page)
  await expect(page).toHaveURL(/wallet-import/)
  await expectBack(page, true)
  await tgBack(page)
  await expect(haveWallet).toBeVisible()
  await expectBack(page, false)

  // The passcode exists now: straight to the form, and Back again.
  await haveWallet.click()
  await expect(page).toHaveURL(/wallet-import/)
  await tgBack(page)
  await expect(haveWallet).toBeVisible()
})

test('U13 existing user: Wallets → Add or import → Back returns Home with the Wallets sheet open', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expectBack(page, false)
  await page.getByTestId('wallet-label-picker').first().click()
  await page.getByTestId('wallet-add-create').click()
  await expect(page).toHaveURL(/wallet-setup/)
  await expectBack(page, true)
  await tgBack(page)
  await expect(page).toHaveURL(/localhost:\d+\/(\?.*)?$/)
  await expect(page.getByTestId('wallet-add-create')).toBeVisible()
})

test('U13 existing user: passcode request → Back returns to the screen that asked, then it works', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await page.locator('[data-tabbar]').getByText('More').click()
  await expect(page).toHaveURL(/app-settings/)
  await page.getByTestId('more-backup').click()
  await expect(page).toHaveURL(/passcode-request/)
  await expectBack(page, true)
  await tgBack(page)
  await expect(page).toHaveURL(/app-settings/)
  await expectBack(page, false)
  // No error toast for a cancel.
  await expect(page.getByRole('status').filter({ hasText: /wrong|error|couldn/i })).toHaveCount(0)

  await page.getByTestId('more-backup').click()
  await expect(page).toHaveURL(/passcode-request/)
  await enterPin(page)
  await expect(page).toHaveURL(/backup-mnemonic/)
  await expectBack(page, true)
})
