/**
 * Add to Home Screen (spec 012): the setup checklist links to /add-to-home only
 * where Telegram can add a shortcut, and the one-time sheet opens right after
 * a wallet is created or imported. Mock knob: localStorage 'tma-mock:home-screen'.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

async function openChecklist(page: Page, homeScreen: string | null, search = '') {
  if (homeScreen)
    await page.addInitScript(s => localStorage.setItem('tma-mock:home-screen', s), homeScreen)
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  await page.evaluate(path => window.history.pushState({}, '', path), `/setup-checklist${search}`)
  await page.evaluate(() => window.dispatchEvent(new PopStateEvent('popstate')))
  await expect(page.getByText('Remaining steps')).toBeVisible()
}

test('checklist offers Add to Home Screen when supported, opens the promo', async ({ page }) => {
  await openChecklist(page, 'missed')
  await page.getByRole('button', { name: 'Add Gasless to Home Screen' }).click()
  await expect(page).toHaveURL(/\/add-to-home/)
  await expect(page.getByText('Open Gasless in one tap')).toBeVisible()
})

test('checklist hides the step where Telegram cannot add a shortcut', async ({ page }) => {
  await openChecklist(page, null)
  await expect(page.getByText('Receive your first USDT').or(page.getByText('First USDT received'))).toBeVisible()
  await expect(page.getByText('Add Gasless to Home Screen')).toHaveCount(0)
})

test('right after import the one-time sheet opens', async ({ page }) => {
  await openChecklist(page, 'missed', '?source=post_import')
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Open Gasless in one tap').last()).toBeVisible()
  await sheet.getByRole('button', { name: 'Add to Home Screen' }).click()
  // The mock client adds the shortcut: the step turns done.
  await expect(page.getByText('On your Home Screen')).toBeVisible()
})
