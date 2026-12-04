/**
 * Mock-mode smoke (spec 017): onboarding create → home funded → amount-first send →
 * result "outcome unknown", in light and dark, in every browser project.
 */
import type { Theme } from './helpers'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { clickMain, enterPin, MOCK_PIN, openScenario, shot } from './helpers'

const THEMES: Theme[] = ['light', 'dark']

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })

    test('onboarding: create a wallet', async ({ page }, info) => {
      await openScenario(page, 'new-user', theme)
      await expect(page.getByRole('button', { name: 'Create new wallet' })).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-1-onboarding`)

      await page.getByRole('button', { name: 'Create new wallet' }).click()
      await expect(page).toHaveURL(/passcode-setup/)
      await page.getByRole('button', { name: 'Set passcode' }).click()
      await expect(page.getByText('Create a passcode')).toBeVisible()
      await page.keyboard.type(MOCK_PIN, { delay: 40 })
      await expect(page.getByText('Repeat the passcode')).toBeVisible()
      await page.keyboard.type(MOCK_PIN, { delay: 40 })

      await expect(page).toHaveURL(/seed-phrase/)
      await page.getByRole('button', { name: 'Tap to reveal' }).click()
      // Words by their number (the grid shows 1-6 and 7-12 as two columns).
      const items = await page.getByRole('listitem').allTextContents()
      const words: string[] = []
      for (const item of items) {
        const m = /^(\d+)\s*([a-z]+)$/.exec(item.trim())
        if (m && Number(m[1]) <= 12)
          words[Number(m[1]) - 1] = m[2]
      }
      expect(words.every(Boolean)).toBe(true)
      await page.getByRole('button', { name: 'I wrote it down' }).click()
      await expect(page.getByText('Check your recovery phrase')).toBeVisible()

      for (let step = 0; step < 3; step++) {
        const prompt = await page.getByText(/^Select word #\d+$/).textContent() ?? ''
        const index = Number(prompt.replace(/\D/g, ''))
        await page.getByRole('button', { name: words[index - 1], exact: true }).first().click()
      }
      // The last correct word may advance on its own; otherwise Continue does.
      await expect(async () => {
        if (!/setup-checklist/.test(page.url()))
          await page.getByRole('button', { name: 'Continue', exact: true }).last().click({ timeout: 1000 })
        await expect(page).toHaveURL(/setup-checklist/, { timeout: 1000 })
      }).toPass({ timeout: 10_000 })
      await expect(page.getByRole('button', { name: 'Go to wallet' })).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-2-wallet-created`)
    })

    test('home (funded) → send → result outcome-unknown', async ({ page }, info) => {
      await openScenario(page, 'outcome-unknown', theme)
      await enterPin(page)
      await expect(page.getByText('1,250.75 USDT')).toBeVisible()
      await expect(page.getByText('Recent activity')).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-3-home-funded`)

      await page.getByRole('button', { name: 'Send', exact: true }).first().click()
      await page.getByText('A TRON address').click()
      await expect(page).toHaveURL(/wallet-transfer/)
      await page.getByRole('group').getByRole('button', { name: '1', exact: true }).click()
      await page.getByRole('group').getByRole('button', { name: '0', exact: true }).click()
      await shot(page, `${info.project.name}-${theme}-4-send-amount`)
      await page.getByRole('button', { name: 'Choose recipient' }).click()
      await expect(page).toHaveURL(/step=to/)

      const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[1])
      await page.locator('input').first().fill(to)
      await clickMain(page, 'Continue', () => expect(page.getByText('Review transfer')).toBeVisible({ timeout: 1000 }))
      await expect(page.getByText('3.14 TRX').first()).toBeVisible()
      await clickMain(page, 'Confirm and send 10 USDT', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
      await enterPin(page)

      await expect(page).toHaveURL(/transaction-result\/.+status=unknown/)
      await expect(page.getByText(/may already be sent/i).first()).toBeVisible()
      await expect(page.getByText(/OUTCOME_UNKNOWN/)).toBeVisible()
      await shot(page, `${info.project.name}-${theme}-5-result-outcome-unknown`)
    })
  })
}

test('funded send: submitted, then confirmed on chain', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await page.getByText('A TRON address').click()
  await page.getByRole('group').getByRole('button', { name: '5', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[0])
  await page.locator('input').first().fill(to)
  await clickMain(page, 'Continue', () => expect(page.getByText('Review transfer')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, 'Confirm and send 5 USDT', () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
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
  await page.goto('/?scenario=funded&theme=light&panel=0&reset=1&platform=ios')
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

// Social screens are behind the socialPayments flag (off by default, also in mock):
// with it on, they render without a page error.
test('social: /request and /checks/new render (flag on)', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', e => pageErrors.push(String(e)))
  await page.addInitScript(() => localStorage.setItem('flag.socialPayments', '1'))
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
  for (const [path, heading] of [['/request', 'Request USDT'], ['/checks/new', 'New check']] as const) {
    await page.evaluate(p => window.history.pushState({}, '', p), path)
    await page.evaluate(() => window.dispatchEvent(new PopStateEvent('popstate')))
    await expect(page.getByText(heading).first()).toBeVisible()
  }
  expect(pageErrors).toEqual([])
})
