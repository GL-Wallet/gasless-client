/**
 * Boot language: `?lang=ru` (the dev/QA option, also what a Telegram client with
 * a Russian UI sends) must translate the app end to end, and the Languages page
 * must switch it back and persist that choice.
 */
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario, openTab } from './helpers'

test('?lang=ru boots in Russian, and the Languages page switches it back', async ({ page }) => {
  await openScenario(page, 'funded', 'dark', { lang: 'ru' })
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75 })

  // The tab bar is translated, not just the page body.
  await expect(page.locator('[data-tabbar]')).toContainText('Кошелёк')
  await expect(page.locator('[data-tabbar]')).toContainText('История')

  await openTab(page, 'Ещё')
  await page.getByRole('button', { name: /Язык/ }).click()
  await expect(page).toHaveURL(/settings\/language/)
  await page.getByRole('button', { name: /English/ }).click()
  // The section header flips with the language (the page itself has no tab bar).
  await expect(page.getByText('Language').first()).toBeVisible()
  await gotoPath(page, '/app-settings')
  await expect(page.locator('[data-tabbar]')).toContainText('Wallet')
  expect(await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':settings-storage'))!
    return (JSON.parse(localStorage.getItem(key)!) as { language?: string }).language
  })).toBe('en')
})
