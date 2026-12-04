/**
 * Owner bug: after some flows the Wallet tab was not highlighted on return.
 * Runs Home's flows out and back (sheet close, Telegram BackButton, browser
 * back) and asserts exactly one lit tab each time, including on a URL with a
 * trailing slash (wouter renders the page; the bar used strict equality).
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.skip(({ browserName }) => browserName !== 'chromium', 'navigation logic: one engine is enough')

async function expectTab(page: Page, name: string) {
  const bar = page.locator('[data-tabbar]')
  await expect(bar).toBeVisible()
  await expect(bar.locator('[aria-current=page]')).toHaveCount(1)
  await expect(bar.locator('[aria-current=page]')).toHaveText(name)
}
const tgBack = (page: Page) => page.evaluate(() => (window as unknown as { Telegram: { WebView: { receiveEvent: (e: string) => void } } }).Telegram.WebView.receiveEvent('back_button_pressed'))

test('the current tab stays highlighted across flows', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expectTab(page, 'Wallet')

  // Sheets on Home.
  await page.getByRole('button', { name: 'Receive', exact: true }).first().click()
  await page.keyboard.press('Escape')
  await expectTab(page, 'Wallet')

  // Send amount, back with the Telegram BackButton and with the browser.
  for (const back of [() => tgBack(page), () => page.goBack()]) {
    await page.getByRole('button', { name: 'Send', exact: true }).first().click()
    await page.getByText('A TRON address').click()
    await expect(page).toHaveURL(/wallet-transfer/)
    await back()
    await expectTab(page, 'Wallet')
  }

  // Exchange and the asset page.
  await page.getByRole('button', { name: 'Exchange', exact: true }).first().click()
  await expect(page).toHaveURL(/wallet-exchange/)
  await tgBack(page)
  await expectTab(page, 'Wallet')
  await page.getByRole('button', { name: /^Dollars/ }).first().click()
  await expect(page).toHaveURL(/transactions\/USDT/)
  await tgBack(page)
  await expectTab(page, 'Wallet')

  // Other tabs and a settings sub-page.
  await page.locator('[data-tabbar]').getByText('Activity').click()
  await expectTab(page, 'Activity')
  await page.locator('[data-tabbar]').getByText('More').click()
  await expectTab(page, 'More')
  await page.getByText('Language').first().click()
  await expect(page).toHaveURL(/settings\/language/)
  await tgBack(page)
  await expectTab(page, 'More')
  await page.locator('[data-tabbar]').getByText('Wallet').click()
  await expectTab(page, 'Wallet')

  // Telegram's Settings button, then back.
  await page.evaluate(() => (window as unknown as { Telegram: { WebView: { receiveEvent: (e: string) => void } } }).Telegram.WebView.receiveEvent('settings_button_pressed'))
  await expectTab(page, 'More')
  await tgBack(page)
  await expectTab(page, 'Wallet')

  // A trailing slash still lights the tab.
  await page.evaluate(() => {
    history.pushState(null, '', '/activity/')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expectTab(page, 'Activity')
})
