import type { Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { expect } from '@playwright/test'

export const MOCK_PIN = '111111'
export const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || path.resolve('test-results/screenshots')

export type Theme = 'light' | 'dark'

/**
 * Opens a mock scenario with clean storage and the dev panel hidden. Platform
 * defaults to iOS (the on-screen keypad); Telegram Desktop hides it, so desktop
 * specs pass `{ platform: 'tdesktop' }`.
 */
export async function openScenario(page: Page, scenario: string, theme: Theme, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({ scenario, theme, panel: '0', reset: '1', platform: 'ios', ...extra })
  await page.goto(`/?${params.toString()}`)
  // Never drive a non-mock server that happens to listen on the test port.
  await expect.poll(() => page.evaluate(() => !!window.__GASLESS_MOCK__), { message: 'not a mock-mode server (npm run dev:mock)' }).toBe(true)
}

export async function enterPin(page: Page) {
  // Every platform renders the shared number pad (desktop too, which also takes
  // keyboard digits). Language-independent on purpose.
  // PIN keys carry letters ("2 ABC"): their accessible name is the digit alone.
  const pad = page.locator('.grid.grid-cols-3').first()
  await expect(pad).toBeAttached()
  for (const digit of MOCK_PIN)
    await pad.getByRole('button', { name: digit, exact: true }).click()
}

/** Desktop: the passcode typed on the physical keyboard (the on-screen pad is hidden there). */
export async function typePin(page: Page) {
  await expect(page.locator('[data-keypad-hidden], .grid.grid-cols-3 > button').first()).toBeAttached()
  await page.keyboard.type(MOCK_PIN, { delay: 30 })
}

/**
 * The screen's primary CTA: the in-page BottomActions pill (it replaced Telegram's
 * MainButton), or the same pill inside an open FloatingSheet. The visible one.
 */
export function mainButton(page: Page) {
  return page.locator('[data-bottom-action=main]:visible').last()
}

/**
 * Clicks the MainButton once it shows `text` and is active, until `done` holds.
 * The app re-binds the button's handler in an effect after the label changes, so
 * an early press can reach the previous handler; real users tap again, so do we.
 */
export async function clickMain(page: Page, text: string | RegExp, done: () => Promise<void>) {
  await expect(mainButton(page)).toHaveText(text)
  await expect(mainButton(page)).toHaveAttribute('data-active', 'true')
  const matches = (label: string) => (typeof text === 'string' ? label.trim() === text : text.test(label))
  await expect(async () => {
    // Never press again once the step happened: the label may now be the next step's.
    if (await done().then(() => true, () => false))
      return
    const button = mainButton(page)
    const label = await button.textContent({ timeout: 500 }).catch(() => null)
    if (label !== null && matches(label) && await button.getAttribute('data-active') === 'true')
      await button.click({ timeout: 1000 })
    await done()
  }).toPass({ timeout: 15_000, intervals: [500, 1000, 1500] })
}

export async function shot(page: Page, name: string) {
  mkdirSync(SCREENSHOT_DIR, { recursive: true })
  // Let entry animations settle.
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`) })
}
