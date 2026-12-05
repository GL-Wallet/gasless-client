/**
 * Screens and states captured by `npm run ui:score` (spec 017, docs/design/system/UI-SCORE.md).
 *
 * To add a screen from another branch, append one entry to SCREENS (keep one entry
 * per block so merges stay clean). `open` starts from a fresh page of the given mock
 * scenario (storage reset, dev panel hidden) and must end on the state to capture;
 * `ready` waits until it is fully drawn (no skeletons), so screenshots are stable.
 */
import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { clickMain, enterPin } from '../helpers'

export interface ScreenSpec {
  /** File-safe id: `<screen>` or `<screen>-<state>`. */
  id: string
  /** Screen name for the judges and the score table (docs/design/scores/<screen>.json). */
  screen: string
  /** default | loading | empty | error | success | unknown | long-text | ... */
  state: string
  /** Mock scenario (src/dev/mock/scenarios.ts). */
  scenario: string
  /** Optional language for long-text checks (en | ru | uk). */
  lang?: 'en' | 'ru' | 'uk'
  /** Walt reference frames the judges compare with (paths under docs/design/references/). */
  references?: string[]
  /** Console errors this state logs on purpose (regex sources); not deducted. */
  expectedConsoleErrors?: string[]
  open: (page: Page) => Promise<void>
}

/** In-app navigation (keeps the unlocked session; a page.goto would ask for the PIN again). */
export async function goInApp(page: Page, path: string) {
  await page.evaluate((to) => {
    history.pushState(null, '', to)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

async function unlock(page: Page) {
  await enterPin(page)
  await expect(page.getByRole('button', { name: 'Send' }).first()).toBeVisible()
}

async function sendFormFilled(page: Page) {
  await unlock(page)
  await page.getByRole('button', { name: 'Send' }).first().click()
  await page.getByText('A TRON address').click()
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[1])
  await page.locator('input').first().fill(to)
  await page.locator('input[type=number]').fill('10')
  await expect(page.getByText(/TRX fee/)).toBeVisible()
}

async function sendToResult(page: Page) {
  await sendFormFilled(page)
  await clickMain(page, /./, () => expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, /./, () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
  await enterPin(page)
  await expect(page).toHaveURL(/transaction-result/)
}

export const SCREENS: ScreenSpec[] = [
  {
    id: 'onboarding',
    screen: 'onboarding',
    state: 'default',
    scenario: 'new-user',
    open: async page => expect(page.getByRole('button', { name: /create/i }).first()).toBeVisible(),
  },
  {
    id: 'passcode-startup',
    screen: 'passcode',
    state: 'default',
    scenario: 'funded',
    open: async page => expect(page.getByText(/passcode/i).first()).toBeVisible(),
  },
  {
    id: 'home',
    screen: 'home',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames'],
    open: async (page) => {
      await unlock(page)
      await expect(page.getByText('Recent activity')).toBeVisible()
    },
  },
  {
    id: 'home-long-text',
    screen: 'home',
    state: 'long-text',
    scenario: 'funded',
    lang: 'uk',
    open: async (page) => {
      await enterPin(page)
      await expect(page.locator('[data-tma-mock-button], nav, [role=tablist]').first()).toBeAttached()
      await page.waitForLoadState('networkidle')
    },
  },
  {
    id: 'home-empty',
    screen: 'home',
    state: 'empty',
    scenario: 'empty',
    open: async page => unlock(page),
  },
  {
    id: 'home-low-trx',
    screen: 'home',
    state: 'low-trx',
    scenario: 'low-trx',
    open: async page => unlock(page),
  },
  {
    id: 'home-error',
    screen: 'home',
    state: 'error',
    scenario: 'errors-network',
    expectedConsoleErrors: ['Error fetching balances'],
    open: async page => unlock(page),
  },
  {
    id: 'send-hub',
    screen: 'send',
    state: 'hub',
    scenario: 'funded',
    open: async (page) => {
      await unlock(page)
      await page.getByRole('button', { name: 'Send' }).first().click()
      await expect(page.getByText('A TRON address')).toBeVisible()
    },
  },
  {
    id: 'send-form',
    screen: 'send',
    state: 'filled',
    scenario: 'funded',
    open: sendFormFilled,
  },
  {
    id: 'send-confirm',
    screen: 'send',
    state: 'confirm',
    scenario: 'funded',
    open: async (page) => {
      await sendFormFilled(page)
      await clickMain(page, /./, () => expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 }))
    },
  },
  {
    id: 'result-submitted',
    screen: 'result',
    state: 'success',
    scenario: 'funded',
    open: sendToResult,
  },
  {
    id: 'result-unknown',
    screen: 'result',
    state: 'unknown',
    scenario: 'outcome-unknown',
    open: async (page) => {
      await sendToResult(page)
      await expect(page).toHaveURL(/status=unknown/)
    },
  },
  {
    id: 'receive',
    screen: 'receive',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await unlock(page)
      await goInApp(page, '/receive')
      await expect(page.getByText(/address/i).first()).toBeVisible()
    },
  },
  {
    id: 'activity',
    screen: 'activity',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await unlock(page)
      await goInApp(page, '/activity')
      await page.waitForLoadState('networkidle')
    },
  },
  {
    id: 'rewards',
    screen: 'rewards',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await unlock(page)
      await goInApp(page, '/referral')
      await page.waitForLoadState('networkidle')
    },
  },
  {
    id: 'settings',
    screen: 'settings',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await unlock(page)
      await goInApp(page, '/app-settings')
      await page.waitForLoadState('networkidle')
    },
  },
]
