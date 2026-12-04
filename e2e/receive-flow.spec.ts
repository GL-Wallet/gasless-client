/**
 * Receive guides a new user (owner, 2026-12-04): checklist "Receive your first
 * USDT" opens the method hub, "From an exchange" goes straight to the address
 * page with the withdrawal steps (no token or network picker), a deposit turns
 * the page into the celebration, and "Done" returns to the checklist with the
 * deposit step done (all steps: "Your wallet is ready"). The mock's "Simulate incoming 50 USDT" stands in
 * for the chain.
 */
import { expect, test } from '@playwright/test'
import { enterPin, mainButton, openScenario } from './helpers'

test('checklist → receive → exchange steps → deposit → celebration → checklist 100 %', async ({ page }) => {
  await openScenario(page, 'empty', 'light')
  await enterPin(page)
  await expect(page.locator('[data-tabbar]')).toBeVisible()
  await page.evaluate(() => {
    window.history.pushState({}, '', '/setup-checklist')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await page.getByRole('button', { name: 'Receive your first USDT' }).click()

  // The method hub: one question, four ways in.
  await expect(page.getByRole('heading', { name: 'How do you want to get USDT?' })).toBeVisible()
  for (const name of [/From an exchange/, /From another wallet/, /Ask a friend/, /Buy USDT/])
    await expect(page.getByRole('button', { name })).toBeVisible()
  await page.getByRole('button', { name: /From an exchange/ }).click()

  // Straight to the address page: TRON for USDT and TRX, the exchange steps, the live watch.
  await expect(page).toHaveURL(/method=exchange/)
  await expect(page.getByRole('heading', { name: 'Your TRON address' })).toBeVisible()
  await expect(page.getByTestId('receive-steps')).toContainText('TRON (TRC-20)')
  await expect(page.getByTestId('deposit-status')).toHaveAttribute('data-status', 'waiting')
  // The watch has read the balance it compares against.
  await expect(page.getByTestId('deposit-status')).toHaveAttribute('data-ready', 'true')

  await page.evaluate(() => window.__GASLESS_MOCK__!.simulateDeposit(50))
  const party = page.getByTestId('deposit-celebration')
  await expect(party).toBeVisible({ timeout: 10_000 })
  await expect(party).toContainText('50 USDT received')

  await expect(mainButton(page)).toHaveText('Done')
  await mainButton(page).click()
  await expect(page).toHaveURL(/\/setup-checklist\?step=deposit/)
  await expect(page.getByText('First USDT received')).toBeVisible()
  // Every step done: the checklist's complete state (the trophy replaces the 100 % ring).
  await expect(page.getByRole('heading', { name: 'Your wallet is ready' })).toBeVisible()
})

test('Home receive sheet goes straight to the address page (no token picker)', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  await page.getByRole('button', { name: 'Receive', exact: true }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: /From another wallet/ }).click()
  await expect(page).toHaveURL(/\/receive\?.*method=wallet/)
  await expect(page.getByRole('heading', { name: 'Your TRON address' })).toBeVisible()
  // From a wallet the QR is open from the start.
  await expect(page.getByLabel('QR code of your address')).toBeVisible()
  await expect(page.getByText('Choose token to deposit')).toHaveCount(0)
})
