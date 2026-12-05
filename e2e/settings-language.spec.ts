/**
 * More → Language: the switch is applied to the app that is already on screen,
 * not only to the page that offers it (`settings.spec.ts` asserts the language
 * page's own copy and that the choice survives a reload; `i18n-boot.spec.ts`
 * boots a fresh app in `?lang=ru`). Nothing asserted that the screens the user
 * is about to return to — More, the tab bar, Activity — are re-rendered in the
 * new language without a reload, which is what a broken i18n subscription would
 * silently stop doing.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario, openTab } from './helpers'

async function openMore(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await openTab(page, 'More')
  await expect(page.getByText('General settings')).toBeVisible()
}

/** More → Language (the row's label depends on the current language), then pick a language. */
async function chooseLanguage(page: Page, rowName: RegExp, native: RegExp) {
  await page.getByRole('button', { name: rowName }).click()
  await expect(page).toHaveURL(/settings\/language/)
  await page.getByRole('button', { name: native }).click()
  await expect(page.getByRole('button', { name: native })).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.__GASLESS_PRESS_BACK__!())
  await expect(page).toHaveURL(/app-settings/)
}

const UKRAINIAN = { row: /^Language|^Мова/, native: /Українська/ }
const ENGLISH = { row: /^Language|^Мова/, native: /English/ }

test('switching to Ukrainian re-renders the screens already built: More, the tab bar and Activity', async ({ page }) => {
  await openMore(page)
  await chooseLanguage(page, UKRAINIAN.row, UKRAINIAN.native)

  // More itself: the rows the user landed back on are in Ukrainian.
  await expect(page.getByText('Загальні налаштування')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Валюта/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Вигляд/ })).toBeVisible()
  await expect(page.getByText('General settings')).toHaveCount(0)
  // The tab bar, rendered by the tab root, follows without a reload.
  const tabs = page.locator('[data-tabbar]')
  await expect(tabs.getByText('Історія', { exact: true })).toBeVisible()
  await expect(tabs.getByText('Ще', { exact: true })).toBeVisible()

  // A screen built after the switch is in Ukrainian too, down to its rows.
  await openTab(page, 'Історія')
  await expect(page.getByRole('heading', { name: 'Історія' })).toBeVisible()
  const rows = page.getByTestId('activity-list').getByRole('button')
  await expect(rows.first()).toBeVisible()
  for (const text of await rows.allTextContents())
    expect(text, `an Activity row stayed in English: ${text}`).toMatch(/(Надіслано|Отримано) ·/)
})

test('switching back to English restores the copy everywhere', async ({ page }) => {
  await openMore(page)
  await chooseLanguage(page, UKRAINIAN.row, UKRAINIAN.native)
  await expect(page.getByText('Загальні налаштування')).toBeVisible()

  await chooseLanguage(page, ENGLISH.row, ENGLISH.native)

  await expect(page.getByText('General settings')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Language/ })).toContainText('English')
  await expect(page.locator('[data-tabbar]').getByText('Activity', { exact: true })).toBeVisible()
  await expect(page.getByText('Загальні налаштування')).toHaveCount(0)
})
