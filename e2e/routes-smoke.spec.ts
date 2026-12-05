/**
 * Route coverage (owner ask: "explore all app routes ... near 100% e2e"): every
 * screen the app can navigate to renders for an unlocked, funded Telegram user,
 * with the social flags on, and rendering it raises no page error.
 *
 * Screens are grouped so one app session covers a whole area (no reload
 * between them) and a failure names the route it happened on. Deep behaviour
 * lives in the feature specs (batch-payroll, exchange, settings, wallets,
 * social, setup); this file is the "every route stays reachable" net.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { collectPageErrors, enterPin, gotoPath, openScenario } from './helpers'

interface RouteCase {
  path: string
  check: () => Promise<void>
}

/** Unlocked app with the social umbrella on (routes are registered at boot). */
async function open(page: Page) {
  await page.addInitScript(() => localStorage.setItem('flag.socialPayments', '1'))
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
}

async function visit(page: Page, routes: RouteCase[]) {
  const errors = collectPageErrors(page)
  for (const { path, check } of routes) {
    await gotoPath(page, path)
    try {
      await check()
    }
    catch (error) {
      throw new Error(`Route ${path} did not render as expected: ${(error as Error).message}`)
    }
  }
  expect(errors, 'page errors while visiting routes').toEqual([])
}

function visible(locator: ReturnType<Page['locator']>) {
  return async () => {
    await expect(locator.first()).toBeVisible()
  }
}

test('tabs: Wallet, Activity, Rewards, More', async ({ page }) => {
  await open(page)
  await visit(page, [
    { path: '/', check: visible(page.getByText('1,250.75 USDT')) },
    { path: '/activity', check: visible(page.getByRole('heading', { name: 'Activity' })) },
    { path: '/referral', check: visible(page.locator('[data-rewards-layout]')) },
    { path: '/referral/friends', check: visible(page.getByText('All friends')) },
    { path: '/app-settings', check: visible(page.getByText('General settings')) },
  ])
})

test('More sub-pages: language, currency, notifications, security, wallets', async ({ page }) => {
  await open(page)
  await visit(page, [
    { path: '/settings/language', check: visible(page.getByText('Українська')) },
    { path: '/settings/currency', check: visible(page.getByText('US dollar')) },
    { path: '/settings/notifications', check: visible(page.getByText('Know when money lands')) },
    { path: '/settings/security', check: visible(page.getByText('Change passcode')) },
    // The list, then one wallet's own page (rename, backups, remove) by tapping it.
    {
      path: '/settings/wallet',
      check: async () => {
        await expect(page.getByTestId('wallets-list')).toBeVisible()
        await page.getByTestId('wallets-row').first().click()
        await expect(page.getByTestId('wallet-detail')).toBeVisible()
        await expect(page).toHaveURL(/\/settings\/wallet\/.+/)
      },
    },
  ])
})

test('wallet setup and protection screens', async ({ page }) => {
  await open(page)
  await visit(page, [
    { path: '/wallet-setup', check: visible(page.getByText('Your own TRON wallet')) },
    { path: '/wallet-import', check: visible(page.getByRole('heading', { name: 'Import a wallet' })) },
    { path: '/connect-wallet', check: visible(page.getByTestId('connect-wallet')) },
    { path: '/wallet-customization', check: visible(page.getByText('Customize your wallet')) },
    { path: '/wallet-update', check: visible(page.getByText('Customize your wallet')) },
    { path: '/wallet-creation-success', check: visible(page.getByRole('heading', { name: 'Your TRON address' })) },
    { path: '/setup-checklist', check: visible(page.getByRole('heading', { name: /wallet is ready|Finish setup/i })) },
    { path: '/add-to-home', check: visible(page.getByText('Open Gasless in one tap')) },
    // Unlocked: the active wallet's phrase can be re-confirmed right here.
    { path: '/seed-phrase-confirmation', check: visible(page.getByText('Check your recovery phrase')) },
    { path: '/seed-phrase', check: visible(page.getByRole('button', { name: /Tap to reveal|recovery phrase/i })) },
    { path: '/passcode-setup', check: visible(page.getByRole('heading', { name: 'Protect your wallet with a passcode' })) },
    { path: '/passcode-request', check: visible(page.locator('.grid.grid-cols-3').first()) },
    { path: '/passcode-startup', check: visible(page.locator('.grid.grid-cols-3').first()) },
    { path: '/passcode-update', check: visible(page.locator('.grid.grid-cols-3').first()) },
  ])
})

test('money screens: send, exchange, receive, result, in progress, backup', async ({ page }) => {
  await open(page)
  await visit(page, [
    { path: '/wallet-transfer', check: visible(page.getByRole('group', { name: 'Amount keypad' })) },
    { path: '/wallet-transfer/TRX', check: visible(page.getByRole('group', { name: 'Amount keypad' })) },
    { path: '/wallet-exchange', check: visible(page.getByTestId('exchange-review')) },
    { path: '/receive', check: visible(page.getByText('How do you want to get USDT?')) },
    { path: '/transactions/USDT', check: visible(page.getByTestId('asset-history')) },
    { path: '/transaction-result/no-txid?status=submitted&kind=transfer&token=USDT', check: visible(page.getByRole('heading', { name: /Sending…|Transaction submitted/ })) },
    { path: '/transaction-result/no-txid?status=failed&kind=exchange&token=USDT', check: visible(page.getByRole('heading', { name: 'Exchange not completed' })) },
    { path: '/transaction-in-progress', check: visible(page.getByTestId('tx-progress')) },
    { path: '/backup-mnemonic', check: visible(page.getByRole('button', { name: /Tap to reveal|recovery phrase/i })) },
    { path: '/backup-private-key', check: visible(page.getByText('Tap to show the private key')) },
  ])
})

test('batch (payroll) screens', async ({ page }) => {
  await open(page)
  await visit(page, [
    { path: '/batch', check: visible(page.getByText('How it works')) },
    { path: '/batch/mock-batch-2', check: visible(page.getByTestId('batch-detail-hero')) },
    { path: '/prepare-batch', check: visible(page.getByTestId('batch-prepare')) },
    { path: '/create-batch', check: visible(page.getByText('No transfers to send')) },
    { path: '/update-batch/mock-batch-2', check: visible(page.getByText(/to 1 address/i)) },
  ])
})

test('social screens (payment links, checks, username lookup)', async ({ page }) => {
  await open(page)
  await visit(page, [
    { path: '/request', check: visible(page.getByTestId('request-form')) },
    { path: '/request/MockReq001', check: visible(page.getByTestId('pay-checkout')) },
    { path: '/request/MockOpen01', check: visible(page.getByTestId('pay-open-amount')) },
    { path: '/request/MockExpir1', check: visible(page.getByTestId('pay-expired')) },
    { path: '/request/MockGone01', check: visible(page.getByTestId('pay-not-found')) },
    { path: '/checks', check: visible(page.getByTestId('checks-page')) },
    { path: '/checks/new', check: visible(page.getByRole('heading', { name: 'New check' })) },
    { path: '/claim', check: visible(page.getByTestId('claim-page')) },
    { path: '/find-by-username', check: visible(page.getByTestId('find-by-username')) },
  ])
})

test('an unknown route keeps the app alive instead of a blank screen', async ({ page }) => {
  await open(page)
  await gotoPath(page, '/does-not-exist')
  // No screen matches: nothing renders, but the app itself is still mounted.
  await expect(page.locator('#root')).toBeAttached()
  // And any tab still works right after (no broken router state).
  await gotoPath(page, '/activity')
  await expect(page.getByRole('heading', { name: 'Activity' })).toBeVisible()
})

test('EVERY route in ROUTES is exercised by the e2e suite', async () => {
  // Guards this file and the feature specs: a new screen added to the router
  // without an e2e path to it fails here, by name.
  const { readdirSync, readFileSync } = await import('node:fs')
  const path = await import('node:path')
  const routesSource = readFileSync(path.resolve('src/shared/constants/routes.ts'), 'utf8')
  const paths = [...routesSource.matchAll(/^\s{2}[A-Z_]+ = '([^']+)'/gm)].map(m => m[1])
  expect(paths.length).toBeGreaterThan(30)
  const specs = readdirSync('e2e', { recursive: true })
    .map(String)
    .filter(f => f.endsWith('.spec.ts'))
    .map(f => readFileSync(path.join('e2e', f), 'utf8'))
    .join('\n')
  // Routes that exist only as a parameter envelope of another tested screen.
  // '/transactions/:token' counts as covered by a test that visits '/transactions/USDT'.
  const covered = (route: string) => {
    const key = route.split('/:')[0]
    return specs.includes(`'${key}`) || specs.includes(`\`${key}`)
  }
  const missing = paths.filter(p => !covered(p))
  expect(missing, 'routes with no e2e reference').toEqual([])
})
