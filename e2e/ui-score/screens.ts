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
  /** Screen name for the judges and the score table (docs/design/screens/scores/<screen>.json). */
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

/** Unlocked, then straight to a route that needs no further input. */
async function openRoute(page: Page, path: string) {
  await unlock(page)
  await goInApp(page, path)
}

/**
 * No loading placeholder left: the app's own Skeleton (shared/ui/skeleton.tsx) and the
 * Walt ghost rows (app/_styles/walt.css). TGUI's `Skeleton` is not caught here, so a
 * screen that uses it asserts on the content that replaces it instead.
 */
async function noSkeletons(page: Page) {
  await expect(page.locator('[class*="animate-skeleton-pulse"], .walt-ghost')).toHaveCount(0)
}

/**
 * The payer's launch of a pay link. Telegram opens the Mini App with
 * `?startapp=pay_<id>` and the app reads it from the page URL
 * (src/shared/lib/telegram/launch.ts:160-189, the path inline web_app buttons take).
 * Telegram's own start_param cannot be injected here: `devInitData` only runs in
 * `--mode browser` with DEV_BOT_TOKEN (vite.config.ts:166, vite/dev-init-data.ts:56)
 * and the harness starts `vite --mode mock` (e2e/ui-score/playwright.config.ts:30), so
 * the URL is the way in. The app is locked again, as on a real relaunch.
 */
async function payLink(page: Page, startapp: string) {
  await page.goto(`/?scenario=funded&panel=0&startapp=${startapp}`)
  await expect(page.getByTestId('pay-checkout')).toHaveCount(0)
  await enterPin(page)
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
  // --- Pay links (openspec/specs/social-ui, spec 016) ----------------------
  {
    id: 'pay-checkout',
    screen: 'pay-request',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      // The full-page checkout the payer lands on, which PaySheet reuses inside its sheet.
      await payLink(page, 'pay_MockReq001')
      await expect(page).toHaveURL(/\/request\/MockReq001$/)
      const checkout = page.getByTestId('pay-checkout')
      await expect(checkout).toBeVisible()
      await expect(checkout.getByTestId('pay-amount')).toHaveText('25')
      await expect(checkout.getByText('Dinner on Friday')).toBeVisible()
      // Home never mounted on this launch, so the checkout fetches the balances itself:
      // the funded wallet, not the zeros it would print for the first moment.
      await expect(checkout.getByText('Balance 1,250.75 USDT')).toBeVisible()
      // The network-fee row starts as a Skeleton: wait for the number, then no bar is left.
      await expect(checkout.getByText(/^about [\d.,]+ TRX/)).toBeVisible()
      await expect(checkout.locator('[class*="animate-skeleton-pulse"]')).toHaveCount(0)
    },
  },
  {
    id: 'pay-open-amount',
    screen: 'pay-request',
    state: 'open-amount',
    scenario: 'funded',
    open: async (page) => {
      // An open request (no amount): the payer says how much on the shared keypad.
      await payLink(page, 'pay_MockOpen01')
      await expect(page).toHaveURL(/\/request\/MockOpen01$/)
      await expect(page.getByTestId('pay-open-amount')).toBeVisible()
      await expect(page.getByRole('group', { name: 'Amount to send' })).toBeVisible()
      await expect(page.getByText('They did not set an amount. You choose how much.')).toBeVisible()
    },
  },
  {
    id: 'payment-request',
    screen: 'payment-request',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/request')
      await expect(page.getByTestId('request-form')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Request USDT' })).toBeVisible()
      await expect(page.getByRole('group', { name: 'Amount to request' })).toBeVisible()
      await expect(page.getByTestId('request-note')).toBeVisible()
    },
  },
  // --- Money: exchange, payroll --------------------------------------------
  {
    id: 'exchange',
    screen: 'exchange',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/wallet-exchange')
      await expect(page.getByTestId('exchange-review')).toBeVisible()
      // The rate line replaces its Skeleton once the quote is in.
      await expect(page.getByTestId('exchange-rate')).toBeVisible()
      await noSkeletons(page)
    },
  },
  {
    id: 'batch',
    screen: 'batch',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/batch')
      await expect(page.getByRole('heading', { name: 'Payroll' })).toBeVisible()
      await expect(page.getByText('How it works')).toBeVisible()
      // The two seeded batches are drawn (their rows carry the total and the state word).
      await expect(page.getByRole('button', { name: /transfers, Completed/ })).toBeVisible()
    },
  },
  {
    id: 'batch-detail',
    screen: 'batch-detail',
    state: 'partly-sent',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/batch/mock-batch-2')
      await expect(page.getByTestId('batch-detail-hero')).toBeVisible()
      await expect(page.getByText('Partly sent').first()).toBeVisible()
    },
  },
  {
    id: 'batch-prepare',
    screen: 'batch-prepare',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/prepare-batch')
      await expect(page.getByTestId('batch-prepare')).toBeVisible()
      // The three sources, then "Repeat a previous batch" (needs the batch list loaded).
      await expect(page.getByTestId('batch-src-paste')).toBeVisible()
      await expect(page.getByTestId('batch-src-repeat').first()).toBeVisible()
    },
  },
  {
    id: 'batch-review',
    screen: 'batch-review',
    state: 'ready',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/prepare-batch')
      const [a, b] = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts)
      // The spreadsheet paste is the only source with no file picker and no per-row typing.
      await page.getByTestId('batch-src-paste').click()
      await page.getByTestId('batch-paste').fill(`${a}\t12.5\tAnna\n${b}\t7.5\tBob`)
      await clickMain(page, 'Read the lines', () => expect(page.getByTestId('batch-rows')).toBeVisible({ timeout: 1000 }))
      await expect(page.getByTestId('batch-row')).toHaveCount(2)
      await expect(page.getByTestId('batch-summary')).toContainText('2 recipients')
      // "Pasted: 2 lines" is a 2.5 s toast over the first row (shared/ui/toaster.tsx): let it
      // go, so the shot shows the recipients and not a pill across them.
      await expect(page.locator('.ds-toast')).toHaveCount(0, { timeout: 6000 })
      // Both rows valid and the fee range in: the review is the CTA.
      await clickMain(page, 'Review 2 transfers', () => expect(page).toHaveURL(/create-batch/, { timeout: 1000 }))
      await expect(page.getByRole('heading', { name: 'Review batch' })).toBeVisible()
    },
  },
  // --- Setup and settings --------------------------------------------------
  {
    id: 'connect-wallet',
    screen: 'connect-wallet',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/connect-wallet')
      await expect(page.getByTestId('connect-wallet')).toBeVisible()
      await expect(page.getByTestId('connect-methods')).toBeVisible()
      // No extension here: the "Get …" list and the trust line are the screen.
      await expect(page.getByText('Gasless never asks for your recovery phrase.')).toBeVisible()
    },
  },
  {
    id: 'setup-checklist',
    screen: 'setup-checklist',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-29-setup-checklist.png'],
    open: async (page) => {
      await openRoute(page, '/setup-checklist')
      await expect(page.getByRole('heading', { name: /wallet is ready|Finish setup/ })).toBeVisible()
      await expect(page.getByText('Remaining steps')).toBeVisible()
    },
  },
  {
    id: 'wallet-setup',
    screen: 'wallet-setup',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/wallet-setup')
      await expect(page.getByRole('heading', { name: 'Your own TRON wallet' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Create new wallet/ })).toBeVisible()
      await expect(page.getByRole('button', { name: /I already have a wallet/ })).toBeVisible()
    },
  },
  {
    id: 'add-to-home',
    screen: 'add-to-home',
    state: 'default',
    scenario: 'funded',
    references: ['walt/frames/ref-02-add-to-home-promo.png'],
    open: async (page) => {
      await openRoute(page, '/add-to-home')
      await expect(page.getByRole('heading', { name: 'Open Gasless in one tap' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Add to Home Screen' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Not now' })).toBeVisible()
    },
  },
  {
    id: 'more-wallet-detail',
    screen: 'wallet-detail',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openMoreSubPage(page, '/settings/wallet')
      await page.getByTestId('wallets-row').first().click()
      await expect(page.getByTestId('wallet-detail')).toBeVisible()
      await expect(page).toHaveURL(/\/settings\/wallet\/.+/)
      await expect(page.getByTestId('wallet-detail-rename')).toBeVisible()
    },
  },
  // --- Rewards, other states ----------------------------------------------
  {
    id: 'rewards-friends',
    screen: 'rewards-friends',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/referral/friends')
      await expect(page.getByRole('heading', { name: 'All friends' })).toBeVisible()
      await expect(page.getByTestId('friends-search')).toBeVisible()
      // The counts land from their Skeleton: the seeded 130 friends are all in. Read the
      // attribute, not the text: the digits are drawn by NumberFlow in a shadow root.
      await expect(page.getByTestId('friends-joined')).toHaveAttribute('data-value', '130')
      await expect(page.getByTestId('friends-list')).toBeVisible()
    },
  },
  {
    id: 'find-by-username',
    screen: 'find-by-username',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      await openRoute(page, '/find-by-username')
      await expect(page.getByTestId('find-by-username')).toBeVisible()
      // The opt-in row settles from its Skeleton switch to the real one.
      await expect(page.getByTestId('findable-toggle')).toBeVisible()
      await noSkeletons(page)
    },
  },
  {
    id: 'tx-in-progress',
    screen: 'tx-in-progress',
    state: 'default',
    scenario: 'funded',
    open: async (page) => {
      // The screen between the passcode and the relay's answer (no draft: the exchange variant).
      await openRoute(page, '/transaction-in-progress')
      await expect(page.getByTestId('tx-progress')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Exchanging…' })).toBeVisible()
    },
  },
]
