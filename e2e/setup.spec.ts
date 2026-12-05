/**
 * First-run setup, the client-only parts: importing an existing phrase, the
 * passcode step refusing a mismatch, and the phrase check refusing a wrong
 * word. The happy paths (create, restore) live in smoke and sign-out specs.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { MOCK_PIN, openScenario } from './helpers'

// The public BIP-39 test phrase mock mode derives its wallets from.
const MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'

async function typePinTwice(page: Page, first = MOCK_PIN, second = MOCK_PIN) {
  // The pad takes the physical keyboard once it is mounted.
  await expect(page.locator('.grid.grid-cols-3').first()).toBeAttached()
  await page.keyboard.type(first, { delay: 40 })
  await expect(page.getByText('Repeat the passcode')).toBeVisible()
  await page.keyboard.type(second, { delay: 40 })
}

test('import a wallet with its 12 words: passcode once, then the checklist', async ({ page }) => {
  await openScenario(page, 'new-user', 'dark')
  await page.getByRole('button', { name: /I already have a wallet|Already have a wallet/ }).click()
  // A brand-new device sets the app passcode first, then the import form.
  await expect(page).toHaveURL(/passcode-setup/)
  await page.getByRole('button', { name: 'Set passcode' }).click()
  await typePinTwice(page)
  await expect(page).toHaveURL(/wallet-import/, { timeout: 20_000 })

  await page.getByPlaceholder('Enter or paste 12 words').fill(MNEMONIC)
  await expect(page.getByText('Phrase looks valid.')).toBeVisible()
  await page.getByRole('button', { name: 'Import wallet' }).click()

  await expect(page).toHaveURL(/setup-checklist/, { timeout: 20_000 })
  const stored = await page.evaluate(() => {
    const find = (suffix: string) => localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith(suffix))!)
    const box = JSON.parse(find(':wallet-storage')) as { addresses: { address: string, name: string }[] }
    return { addresses: box.addresses, setup: localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith(':wallet-setup-status'))!) }
  })
  expect(stored.addresses).toHaveLength(1)
  // Same phrase, same address as mock mode's own wallet.
  expect(stored.addresses[0].address).toBe(await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.wallet))
  // Imported: the phrase is the user's own copy, so no "not backed up" nag.
  expect(stored.setup ?? '').not.toContain('pending')
})

test('the passcode step refuses two different passcodes and creates nothing', async ({ page }) => {
  await openScenario(page, 'new-user', 'dark')
  await page.getByRole('button', { name: 'Create new wallet' }).click()
  await expect(page).toHaveURL(/passcode-setup/)
  await page.getByRole('button', { name: 'Set passcode' }).click()
  await typePinTwice(page, '111111', '222222')

  await expect(page.getByText('Passcodes didn’t match. Try again.')).toBeVisible()
  // Nothing was written: the wallet is only created after the passcode.
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.endsWith(':wallet-storage')))).toBe(false)
})

test('the phrase check refuses a wrong word and stays on the same step', async ({ page }) => {
  await openScenario(page, 'new-user', 'dark')
  await page.getByRole('button', { name: 'Create new wallet' }).click()
  await page.getByRole('button', { name: 'Set passcode' }).click()
  await typePinTwice(page)
  await expect(page).toHaveURL(/seed-phrase/)
  await page.getByRole('button', { name: 'Tap to reveal' }).click()
  const words: string[] = []
  for (const item of await page.getByRole('listitem').allTextContents()) {
    const m = /^(\d+)\s*([a-z]+)$/.exec(item.trim())
    if (m && Number(m[1]) <= 12)
      words[Number(m[1]) - 1] = m[2]
  }
  await page.getByRole('button', { name: 'I wrote it down' }).click()

  const prompt = await page.getByText(/^Select word #\d+$/).textContent() ?? ''
  const index = Number(prompt.replace(/\D/g, ''))
  const correct = words[index - 1]
  const wrong = words.find(w => w !== correct && !prompt.includes(w))!
  await page.getByRole('button', { name: wrong, exact: true }).first().click()
  await expect(page.getByText(new RegExp(`Not word #${index}`))).toBeVisible()

  await page.getByRole('button', { name: correct, exact: true }).first().click()
  // The right word fills its slot and the error line goes away.
  await expect(page.getByRole('list', { name: 'Words to check' })).toContainText(correct)
  await expect(page.getByText(new RegExp(`Not word #${index}`))).toHaveCount(0)
})
