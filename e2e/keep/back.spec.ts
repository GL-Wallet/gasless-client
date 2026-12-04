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

/**
 * Every route, entered with an in-app push from Home (as a tap would): Back
 * shows (roots excepted) and lands back on Home. Pages that redirect on entry
 * (a guard) must still leave Back working: never a loop, never nowhere.
 */
const PUSHED_FROM_HOME = [
  '/settings/language',
  '/settings/notifications',
  '/settings/security',
  '/settings/currency',
  '/settings/wallet',
  '/wallet-setup',
  '/wallet-import',
  '/wallet-update',
  '/wallet-customization',
  '/wallet-creation-success?source=home',
  '/connect-wallet',
  '/setup-checklist',
  '/add-to-home',
  '/seed-phrase?from=home',
  '/seed-phrase-confirmation?from=home',
  '/passcode-update',
  '/wallet-transfer',
  '/wallet-transfer/USDT',
  '/wallet-exchange',
  `/transactions/USDT`,
  `/transaction-result/${'ab'.repeat(32)}?status=unknown&kind=transfer&token=USDT`,
  '/transaction-in-progress',
  '/referral/friends',
  '/backup-private-key',
  '/batch',
  '/create-batch',
  '/prepare-batch',
  '/request',
  '/receive?source=home',
  '/checks',
  '/checks/new',
  '/claim',
  '/find-by-username',
  '/cloud-storage-debug',
]

const pathOf = (page: Page) => page.evaluate(() => window.location.pathname)

test('U13 every route pushed from Home: Back shows and returns Home', async ({ page }) => {
  test.setTimeout(240_000)
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator('[data-tabbar]')).toBeVisible()
  const problems: string[] = []
  for (const url of PUSHED_FROM_HOME) {
    await page.evaluate(to => window.history.pushState(null, '', to), url)
    await page.waitForTimeout(600)
    const landed = await pathOf(page)
    const visible = await page.evaluate(() => document.documentElement.dataset.tgBack === '1')
    const isRoot = ['/', '/activity', '/referral', '/app-settings', '/passcode-startup'].includes(landed)
    if (!isRoot && !visible)
      problems.push(`${url} (at ${landed}): no Back`)
    if (isRoot && visible)
      problems.push(`${url} (at ${landed}): Back on a root`)
    if (!isRoot) {
      await tgBack(page)
      await page.waitForTimeout(600)
      const after = await pathOf(page)
      if (after !== '/')
        problems.push(`${url} (at ${landed}): Back landed on ${after}`)
    }
    // Home again for the next one (whatever happened).
    if (await pathOf(page) !== '/') {
      await page.evaluate(() => window.history.pushState(null, '', '/'))
      await page.waitForTimeout(300)
    }
  }
  expect(problems).toEqual([])
})

test('U13 real entry points: tabs, hubs and More pages go back where they came from', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  const tab = (name: string) => page.locator('[data-tabbar]').getByText(name)

  // Home → Send hub → address step → Back = Home.
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await expect(page).toHaveURL(/wallet-transfer/)
  await expectBack(page, true)
  await tgBack(page)
  await expect(page).toHaveURL(/localhost:\d+\/(\?.*)?$/)

  // Home → asset page → Send → Back = asset page → Back = Home.
  await page.getByRole('button', { name: /^Dollars/ }).first().click()
  await expect(page).toHaveURL(/transactions\/USDT/)
  await expectBack(page, true)
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await expect(page).toHaveURL(/wallet-transfer/)
  await tgBack(page)
  await expect(page).toHaveURL(/transactions\/USDT/)
  await tgBack(page)
  await expect(page).toHaveURL(/localhost:\d+\/(\?.*)?$/)

  // More → Wallets → Add wallet (setup) → Back = Wallets → Back = More.
  await tab('More').click()
  await expectBack(page, false)
  await page.getByTestId('more-wallets').click()
  await expect(page).toHaveURL(/settings\/wallet$/)
  await expectBack(page, true)
  await page.getByTestId('wallets-import').click()
  await expect(page).not.toHaveURL(/settings\/wallet$/)
  await expectBack(page, true)
  await tgBack(page)
  await expect(page).toHaveURL(/settings\/wallet$/)
  await tgBack(page)
  await expect(page).toHaveURL(/app-settings/)

  // More → Passcode & biometrics → Change passcode → Back = Security → Back = More.
  await page.getByText('Passcode & biometrics').click()
  await expect(page).toHaveURL(/settings\/security/)
  await page.evaluate(() => window.history.pushState(null, '', '/passcode-update'))
  await expect(page).toHaveURL(/passcode-update/)
  await expectBack(page, true)
  await tgBack(page)
  await expect(page).toHaveURL(/settings\/security/)
  await tgBack(page)
  await expect(page).toHaveURL(/app-settings/)
})

test('U13 deep links: Back goes to the screen\'s parent, never nowhere', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  for (const [url, parent] of [
    ['/settings/language', /app-settings/],
    ['/referral/friends', /\/referral$/],
    ['/wallet-exchange', /localhost:\d+\/(\?.*)?$/],
  ] as const) {
    await page.goto(url)
    await expectBack(page, true)
    await tgBack(page)
    await expect(page).toHaveURL(parent)
  }
})
