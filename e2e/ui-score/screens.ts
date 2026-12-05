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
import { awaitBalances, clickMain, enterPin } from '../helpers'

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

/**
 * Amount-first Send: keypad, then "Choose recipient" opens the address field on its own step.
 * The old helper typed into an inline `input[type=number]` that no longer exists, so every
 * send/result capture timed out at 90 s waiting for a fee label.
 */
async function sendFormFilled(page: Page) {
  await unlock(page)
  await page.getByRole('button', { name: 'Send' }).first().click()
  await page.getByText('A TRON address').click()
  await expect(page).toHaveURL(/wallet-transfer/)
  await page.getByRole('group').getByRole('button', { name: '1', exact: true }).click()
  await page.getByRole('group').getByRole('button', { name: '0', exact: true }).click()
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[1])
  await page.locator('input').first().fill(to)
  await expect(page.getByText(/Network fee/)).toBeVisible()
}

async function sendToResult(page: Page) {
  await sendFormFilled(page)
  await clickMain(page, /./, () => expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 }))
  await clickMain(page, /./, () => expect(page).toHaveURL(/passcode-request/, { timeout: 1000 }))
  await enterPin(page)
  await expect(page).toHaveURL(/transaction-result/)
}

/** Unlocked Home with the seeded balances in the store (the More pages print them). */
async function unlockWithBalances(page: Page) {
  await unlock(page)
  await awaitBalances(page, { USDT: 1250.75 })
}

/** More tab: the profile header, then the grouped settings with their current values. */
async function openMore(page: Page) {
  await unlockWithBalances(page)
  await goInApp(page, '/app-settings')
  await expect(page.getByTestId('more-profile')).toBeVisible()
  await expect(page.getByText('General settings')).toBeVisible()
  // The rows print live values, so a screenshot taken before the store settles would differ.
  await expect(page.getByRole('button', { name: /^Currency/ })).toContainText('USD')
  await expect(page.getByRole('button', { name: /^Language/ })).toContainText('English')
  await expect(page.getByRole('button', { name: /^Wallets/ })).toContainText('Main wallet')
}

/** More ▸ one sub-page: a pushed page under Telegram's header, drawn after its stagger. */
async function openMoreSubPage(page: Page, path: string) {
  await openMore(page)
  await goInApp(page, path)
}

/** Asset detail (Walt ref-32/33): the head, then the loaded history, then "About". */
async function openAsset(page: Page, token: 'USDT' | 'TRX') {
  await unlockWithBalances(page)
  await goInApp(page, `/transactions/${token}`)
  await expect(page.getByTestId('asset-hero')).toBeVisible()
  await expect(page.getByTestId('asset-about')).toBeVisible()
  // No skeletons in the history card: the rows (or the empty state) are in place.
  await expect(page.getByTestId('asset-history')).toBeVisible()
  await expect(page.getByTestId('asset-history').locator('.walt-ghost')).toHaveCount(0)
}

/** Activity with a filter applied: the list is client-side, so rows are there at once. */
async function openActivityFiltered(page: Page) {
  await unlock(page)
  await goInApp(page, '/activity')
  await expect(page.getByTestId('activity-list').getByRole('button').first()).toBeVisible()
  await page.getByTestId('activity-bar').getByText('Sent', { exact: true }).click()
  const rows = page.getByTestId('activity-list').getByRole('button')
  await expect(rows.first()).toHaveAttribute('aria-label', /^Sent/)
  await expect(page.getByTestId('activity-loading-more')).toHaveCount(0)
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
  {
    id: 'more',
    screen: 'more',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-37-more-menu.png'],
    open: openMore,
  },
  {
    id: 'more-language',
    screen: 'language',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-43-language.png'],
    open: async (page) => {
      await openMoreSubPage(page, '/settings/language')
      // The current language carries the check: nothing here loads late, but the
      // stagger and the pressed row must have settled before the shot.
      await expect(page.getByRole('button', { name: /^English/ })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('button', { name: /^Українська/ })).toHaveAttribute('aria-pressed', 'false')
    },
  },
  {
    id: 'more-currency',
    screen: 'currency',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-38-settings.png'],
    open: async (page) => {
      await openMoreSubPage(page, '/settings/currency')
      await expect(page.getByText('US dollar').first()).toBeVisible()
      // The preview prints the user's own balance in both formats: wait for the number, not the card.
      await expect(page.getByText('Tether USD')).toBeVisible()
      await expect(page.getByText('$1,250.75')).toBeVisible()
      await expect(page.getByText('1,250.75 USDT')).toBeVisible()
    },
  },
  {
    id: 'more-notifications',
    screen: 'notifications',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-42-notifications.png'],
    open: async (page) => {
      await openMoreSubPage(page, '/settings/notifications')
      // Hero (sticker + title), then the opt-in row with its switch.
      await expect(page.getByText(/Know when money lands|Notifications are on/)).toBeVisible()
      await expect(page.getByRole('checkbox', { name: 'Transfers' })).toBeVisible()
    },
  },
  {
    id: 'more-security',
    screen: 'security',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames'],
    open: async (page) => {
      await openMoreSubPage(page, '/settings/security')
      await expect(page.getByText(/Your wallet is locked/)).toBeVisible()
      await expect(page.getByRole('button', { name: /Change passcode/ })).toBeVisible()
      // The footer states why biometrics is read-only on this device (no switch to wait for).
      await expect(page.getByText(/Biometrics isn't available|Unlock Gasless with Face ID/)).toBeVisible()
    },
  },
  {
    id: 'more-wallets',
    screen: 'wallets',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames'],
    open: async (page) => {
      await openMoreSubPage(page, '/settings/wallet')
      const rows = page.getByTestId('wallets-row')
      await expect(rows).toHaveCount(1)
      // The row's trailing value is the wallet's balance: no skeleton, no "$0.00" placeholder.
      await expect(rows.first()).toContainText('Active')
      await expect(rows.first()).toContainText('$1,250.75')
    },
  },
  {
    id: 'asset-usdt',
    screen: 'asset',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-32-asset-detail.png'],
    open: async page => openAsset(page, 'USDT'),
  },
  {
    id: 'asset-trx',
    screen: 'asset',
    state: 'trx',
    scenario: 'funded',
    references: ['walt/frames/ref-33-asset-detail-notes.png'],
    open: async page => openAsset(page, 'TRX'),
  },
  {
    id: 'activity-sent',
    screen: 'activity',
    state: 'sent',
    scenario: 'funded',
    references: ['walt/frames'],
    open: openActivityFiltered,
  },
  {
    id: 'receive-address',
    screen: 'receive',
    state: 'address',
    scenario: 'funded',
    references: ['walt/frames/ref-16-receive-address.png'],
    open: async (page) => {
      await unlock(page)
      await goInApp(page, '/receive?method=wallet')
      // The address page (not the method hub): title, the address card with its QR
      // open, the steps, and the live deposit watch.
      await expect(page.getByRole('heading', { name: 'Your TRON address' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Copy address/ })).toBeVisible()
      await expect(page.getByTestId('receive-steps')).toBeVisible()
      await expect(page.getByTestId('deposit-status')).toBeVisible()
    },
  },
  {
    id: 'activity-tx-sheet',
    screen: 'activity-detail',
    state: 'sheet',
    scenario: 'funded',
    references: ['walt/frames'],
    open: async (page) => {
      await unlock(page)
      await goInApp(page, '/activity')
      await page.getByTestId('activity-list').getByRole('button').first().click()
      const sheet = page.getByRole('dialog')
      await expect(sheet).toBeVisible()
      await expect(sheet.getByTestId('tx-timeline')).toBeVisible()
      await expect(sheet.getByTestId('tx-detail-actions')).toBeVisible()
    },
  },
  {
    id: 'more-appearance-sheet',
    screen: 'more-appearance',
    state: 'sheet',
    scenario: 'funded',
    references: ['walt/frames'],
    open: async (page) => {
      await openMore(page)
      await page.getByRole('button', { name: /^Appearance/ }).click()
      const sheet = page.getByRole('dialog')
      await expect(sheet).toBeVisible()
      await expect(sheet.locator('[data-appearance]')).toHaveCount(3)
      // System is the default choice and carries the check.
      await expect(sheet.locator('[data-appearance=system]')).toHaveAttribute('aria-pressed', 'true')
    },
  },
  {
    id: 'sign-sheet',
    screen: 'sign',
    state: 'review',
    scenario: 'funded',
    references: ['walt/frames'],
    open: async (page) => {
      // The signing sheet only exists for a connected wallet; the DEV gallery renders
      // it over the real Home with made-up wallets (e2e/own-wallet-shots.spec.ts uses
      // the same states), so it needs no signer and no network.
      await page.goto('/__own-wallet?state=sign-review&panel=0')
      const sheet = page.getByTestId('signing-sheet')
      await expect(sheet).toHaveAttribute('data-phase', 'review')
      await expect(sheet.getByRole('button', { name: /^Sign in / })).toBeVisible()
      await expect(sheet.getByTestId('external-sign-notice')).toBeVisible()
    },
  },
]
