/**
 * Mock-mode smoke (spec 017): onboarding create → home funded → send form →
 * result "outcome unknown", in light and dark, in every browser project.
 */
import type { Theme } from './helpers'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { clickMain, enterPin, openScenario, shot } from './helpers'

const THEMES: Theme[] = ['light', 'dark']

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })

    test('onboarding: create a wallet', async ({ page }, info) => {
      await openScenario(page, 'new-user', theme)
      await expect(page.getByRole('button', { name: 'Create a wallet' })).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-1-onboarding`)

      await page.getByRole('button', { name: 'Create a wallet' }).click()
      await expect(page.getByText('Create New Passcode')).toBeVisible()
      await page.keyboard.type('111111')
      await expect(page.getByText('Re-enter Passcode')).toBeVisible()
      await page.keyboard.type('111111')

      await page.getByText('Tap to show the words').click()
      const words: string[] = []
      for (let i = 1; i <= 12; i++) {
        const item = page.getByText(`${i}.`, { exact: true }).locator('..')
        words.push((await item.textContent() ?? '').replace(`${i}.`, '').trim())
      }
      expect(words.every(Boolean)).toBe(true)
      await page.getByRole('button', { name: 'I wrote it down' }).click()

      await expect(page.getByText('Check your recovery phrase')).toBeVisible()
      for (let step = 0; step < 3; step++) {
        const prompt = await page.getByText(/^Select word #\d+$/).textContent() ?? ''
        const index = Number(prompt.replace(/\D/g, ''))
        await page.getByRole('button', { name: words[index - 1], exact: true }).first().click()
      }
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page).not.toHaveURL(/seed-phrase/)
      await shot(page, `${info.project.name}-${theme}-2-wallet-created`)
    })

    test('home (funded) → send form → result outcome-unknown', async ({ page }, info) => {
      await openScenario(page, 'outcome-unknown', theme)
      await enterPin(page)
      await expect(page.getByText('1,250.75 USDT')).toBeVisible()
      await expect(page.getByText('Transaction history')).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-3-home-funded`)

      await page.getByRole('button', { name: 'Send' }).first().click()
      await page.getByText('A TRON address').click()
      await expect(page).toHaveURL(/wallet-transfer/)
      const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[1])
      await page.locator('input').first().fill(to)
      await page.locator('input[type=number]').fill('10')
      await expect(page.getByText('+ 3.14 TRX fee')).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-4-send-form`)

      await clickMain(page, 'Send', () => expect(page.getByText('Confirm Transaction')).toBeVisible({ timeout: 1000 }))
      await clickMain(page, 'Sign', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
      await enterPin(page)

      await expect(page).toHaveURL(/transaction-result\/.+status=unknown/)
      await expect(page.getByText('Your transfer may already be sent')).toBeVisible()
      await expect(page.getByText(/OUTCOME_UNKNOWN/)).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-5-result-outcome-unknown`)
    })
  })
}

test('funded send: submitted, then confirmed on chain', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await page.getByRole('button', { name: 'Send' }).first().click()
  await page.getByText('A TRON address').click()
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[0])
  await page.locator('input').first().fill(to)
  await page.locator('input[type=number]').fill('5')
  await expect(page.getByText('+ 3.14 TRX fee')).toBeVisible()
  await clickMain(page, 'Send', () => expect(page.getByText('Confirm Transaction')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, 'Sign', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
  await enterPin(page)
  await expect(page).toHaveURL(/transaction-result\/[0-9a-f]{64}\?status=submitted/)
  // The mock chain confirms a few seconds after the first status poll.
  await expect(page.getByText(/sent|confirmed/i).first()).toBeVisible({ timeout: 20_000 })
})

/**
 * Firefox tracking protection and ad blockers block dev URLs that contain
 * "analytics" or "posthog". The app must still start; until every such import is
 * lazy, the dev overlay must at least say why the page is blank.
 */
test('blocked analytics URLs: app renders, or the dev overlay explains', async ({ page }) => {
  await page.route(/analytics|posthog/i, route => route.abort('blockedbyclient'))
  // Not openScenario: when the module graph is blocked, the mock never starts.
  await page.goto('/?scenario=funded&theme=light&panel=0&reset=1')
  const staticAnalytics = /^import\s[^\n]*['"](?:@telegram-apps\/analytics|@\/shared\/lib\/analytics)['"]/m
  const blocking = ['src/app/main.tsx', 'src/app/App.tsx'].some(f => staticAnalytics.test(readFileSync(f, 'utf8')))
  if (blocking) {
    test.info().annotations.push({ type: 'known', description: 'analytics is imported statically: blocked URL stops the app (overlay shown)' })
    await expect(page.locator('#gasless-dev-overlay')).toBeAttached()
  }
  else {
    await expect(page.getByText(/passcode/i).first()).toBeVisible()
  }
})
