/**
 * Owner bug (iPhone): "Face ID succeeds and the app stays on the passcode
 * screen". Root cause: a result that was not a token matching the in-memory
 * hash was dropped without a word, and on a cold start Face ID can answer
 * before the hash is read (the hash was still empty). Mock biometry knobs:
 * src/dev/telegram-env.ts.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, MOCK_PIN, openScenario, shot } from './helpers'

/** Seeds the funded wallet with Face ID on, then launches the app again (locked). */
async function launch(page: Page, token: string | null, knobs: Record<string, string> = {}) {
  await openScenario(page, 'funded', 'dark')
  await page.evaluate(({ knobs, token }) => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':settings-storage'))!
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), isBiometryEnabled: true }))
    localStorage.setItem('tma-mock:biometry', '1')
    localStorage.setItem('tma-mock:biometry-granted', '1')
    if (token === null)
      localStorage.removeItem('tma-mock:biometry-token')
    else
      localStorage.setItem('tma-mock:biometry-token', token)
    for (const [k, v] of Object.entries(knobs))
      localStorage.setItem(k, v)
  }, { knobs, token })
  await relaunch(page)
}

async function relaunch(page: Page) {
  await page.goto('/?scenario=funded&theme=dark&panel=0&platform=ios')
}

const prompts = (page: Page) => page.evaluate(() => (window as any).__tmaBiometryPrompts ?? 0)
const storedToken = (page: Page) => page.evaluate(() => localStorage.getItem('tma-mock:biometry-token'))

test('Face ID answers before the passcode hash is read: it still unlocks', async ({ page }) => {
  await launch(page, MOCK_PIN, { 'tma-mock:storage-delay:passcode-storage': '2500' })
  await expect(page).toHaveURL(/passcode-startup/)
  await expect(page).not.toHaveURL(/passcode-/, { timeout: 15_000 })
  expect(await prompts(page)).toBe(1)
})

test('stale token: a visible line, the passcode once, then Face ID works again (self-heal)', async ({ page }) => {
  await launch(page, '222222')
  await expect(page.getByText('Face ID needs to be set up again: enter your passcode once')).toBeVisible()
  await expect(page).toHaveURL(/passcode-startup/)
  await shot(page, 'biometry-reenroll-dark')
  await enterPin(page)
  await expect(page).not.toHaveURL(/passcode-/)
  // The token now holds the current passcode (compared in the test, never printed).
  await expect.poll(() => storedToken(page).then(t => t === MOCK_PIN)).toBe(true)
  await relaunch(page)
  await expect(page).not.toHaveURL(/passcode-/, { timeout: 15_000 })
})

test('no token on this device (Face ID turned on elsewhere): the same line, then self-heal', async ({ page }) => {
  await launch(page, null)
  await expect(page.getByText('Face ID needs to be set up again: enter your passcode once')).toBeVisible()
  await enterPin(page)
  await expect(page).not.toHaveURL(/passcode-/)
  await expect.poll(() => storedToken(page).then(t => t === MOCK_PIN)).toBe(true)
})

test('cancelled: a visible line and the keypad unlocks', async ({ page }) => {
  await launch(page, MOCK_PIN, { 'tma-mock:biometry-auth': 'cancel' })
  await expect(page.getByText('Face ID didn’t work. Enter your passcode.')).toBeVisible()
  await enterPin(page)
  await expect(page).not.toHaveURL(/passcode-/)
  // A cancel never touches the token.
  expect(await storedToken(page).then(t => t === MOCK_PIN)).toBe(true)
})

test('the screen mounts again while Face ID is open: one prompt, and it still unlocks', async ({ page }) => {
  await launch(page, MOCK_PIN, { 'tma-mock:biometry-delay': '1500' })
  await expect(page).toHaveURL(/passcode-startup/)
  // Unmount and mount the unlock screen while the prompt is open; tap the Face ID key too.
  await page.evaluate(() => {
    history.pushState({}, '', '/passcode-request')
    dispatchEvent(new PopStateEvent('popstate'))
    history.pushState({}, '', '/passcode-startup')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await page.getByRole('button', { name: 'Use Face ID' }).click({ timeout: 1000 }).catch(() => {})
  await expect(page).not.toHaveURL(/passcode-/, { timeout: 15_000 })
  expect(await prompts(page)).toBe(1)
})
