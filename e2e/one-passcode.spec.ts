/**
 * ONE app passcode (owner bug: "it requires a NEW passcode each time I create
 * or import a new wallet"). Adding a wallet never shows passcode setup; a
 * wallet left encrypted with a previous passcode is kept and can be unlocked.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import CryptoJS from 'crypto-js'
import { enterPin, MOCK_PIN, openScenario, shot } from './helpers'

const OLD_PIN = '222222'
// A second wallet (BIP-39 test vector), encrypted with an older passcode.
const OLD_PHRASE = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const OLD_ADDRESS = 'TUJ2YbSDGtCqzRz7quPQidRCMC98jDAPXc'

async function unlocked(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page).not.toHaveURL(/passcode-/)
}

/** In-app navigation (a page load would lock the app again). */
async function wallets(page: Page) {
  await page.evaluate(() => {
    history.pushState({}, '', '/settings/wallet')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByTestId('wallets-list')).toBeVisible()
}

test('add a wallet while unlocked: no passcode setup screen, the wallet uses the app passcode', async ({ page }) => {
  await unlocked(page)
  await wallets(page)
  const seen: string[] = []
  page.on('framenavigated', f => f === page.mainFrame() && seen.push(f.url()))
  await page.getByTestId('wallets-create').click()
  await expect(page).toHaveURL(/seed-phrase/)
  expect(seen.some(u => /passcode-setup/.test(u))).toBe(false)
  await expect(page.getByText('Create a passcode')).toHaveCount(0)

  // Two wallets, both open with the one passcode (checked in the page, never logged).
  const check = await page.evaluate((pin) => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
    const list = JSON.parse(localStorage.getItem(key)!).addresses as Array<{ encryptedMnemonic: string }>
    return { count: list.length, blobs: list.map(w => w.encryptedMnemonic), pin }
  }, MOCK_PIN)
  expect(check.count).toBe(2)
  for (const blob of check.blobs)
    expect(CryptoJS.AES.decrypt(blob, MOCK_PIN).toString(CryptoJS.enc.Utf8)).toMatch(/^[a-z]+( [a-z]+){11}$/)
})

test('import while unlocked: straight to the form, never setup', async ({ page }) => {
  await unlocked(page)
  await wallets(page)
  await page.getByTestId('wallets-import').click()
  // Unlocked session: straight to the import form.
  await expect(page).toHaveURL(/wallet-import/)
  expect(page.url()).not.toMatch(/passcode-setup/)
})

for (const theme of ['dark', 'light'] as const) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme })
    test(`legacy (${theme}): a wallet under an older passcode is kept, marked, and unlocks with that passcode`, async ({ page }, info) => {
      await openScenario(page, 'funded', theme)
      // Seed the state an older build could leave: wallet B under OLD_PIN, hash under MOCK_PIN.
      await page.evaluate(({ address, blob }) => {
        const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
        const box = JSON.parse(localStorage.getItem(key)!)
        box.addresses.push({ name: 'Old wallet', address, balances: { TRX: 0, USDT: 0 }, encryptedMnemonic: blob })
        localStorage.setItem(key, JSON.stringify(box))
      }, { address: OLD_ADDRESS, blob: CryptoJS.AES.encrypt(OLD_PHRASE, OLD_PIN).toString() })
      await page.goto(`/?scenario=funded&theme=${theme}&panel=0`)
      await enterPin(page)
      await expect(page.getByText(/locked with a previous passcode/i).first()).toBeVisible()

      await wallets(page)
      await expect(page.getByTestId('wallets-row-locked')).toHaveCount(1)
      await shot(page, `${info.project.name}-${theme}-passcode-1-list`)
      await page.getByTestId('wallets-row').filter({ hasText: 'Old wallet' }).click()
      await expect(page.getByTestId('wallet-detail-locked')).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-passcode-2-detail`)
      await page.getByTestId('wallet-detail-unlock-old').click()
      const sheet = page.getByTestId('unlock-old-passcode')
      await expect(sheet).toBeVisible()

      // A wrong code changes nothing.
      for (const d of '999999')
        await sheet.getByRole('button', { name: d, exact: true }).click()
      await expect(sheet.getByText(/doesn’t open this wallet/)).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-passcode-3-sheet`)

      await expect(async () => {
        for (const d of OLD_PIN)
          await sheet.getByRole('button', { name: d, exact: true }).click({ timeout: 1000 })
        await expect(page.getByTestId('wallet-detail-locked')).toHaveCount(0, { timeout: 1500 })
      }).toPass({ timeout: 10_000 })

      const stored = await page.evaluate((address) => {
        const key = Object.keys(localStorage).find(k => k.endsWith(':wallet-storage'))!
        return JSON.parse(localStorage.getItem(key)!).addresses.find((w: { address: string }) => w.address === address)
      }, OLD_ADDRESS)
      expect(CryptoJS.AES.decrypt(stored.encryptedMnemonic, MOCK_PIN).toString(CryptoJS.enc.Utf8)).toBe(OLD_PHRASE)
      // The old blob is kept.
      expect(CryptoJS.AES.decrypt(stored.previousEncryptedMnemonics[0], OLD_PIN).toString(CryptoJS.enc.Utf8)).toBe(OLD_PHRASE)
    })
  })
}
