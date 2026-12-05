/**
 * Spec 015 screenshot harness (not a test): every own-wallet screen and state
 * in light/dark x iOS/Android x 390/360 widths, for the UI score loop
 * (docs/design/system/UI-SCORE.md). Runs only with E2E_SHOTS_DIR set:
 *   E2E_OWN_WALLET_PORT=5340 E2E_SHOTS_DIR=/tmp/shots npx playwright test -c playwright.own-wallet.config.ts
 * Made-up wallets from the DEV gallery (/__own-wallet); no network.
 */
import type { Browser, Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { devices, expect, test } from '@playwright/test'

const DIR = process.env.E2E_SHOTS_DIR
const ONLY = process.env.E2E_SHOTS_ONLY?.split(',')

const PLATFORMS = { ios: devices['iPhone 13'], android: devices['Pixel 7'] }
const WIDTHS = { 390: { width: 390, height: 844 }, 360: { width: 360, height: 740 } }

interface Shot {
  name: string
  url: string
  ready: string
  act?: (page: Page) => Promise<void>
}

const SHOTS: Shot[] = [
  { name: 'home-connected', url: '/__own-wallet?state=home-connected', ready: 'wallet-kind-badge' },
  { name: 'switcher', url: '/__own-wallet?state=switcher', ready: 'wallet-switcher' },
  { name: 'picker', url: '/__own-wallet?state=picker', ready: 'wallet-label-picker' },
  // Press and hold (right click in the harness) on a wallet: Rename / Disconnect.
  { name: 'switcher-actions', url: '/__own-wallet?state=switcher', ready: 'wallet-switcher', act: async (page) => {
    await page.getByTestId('wallet-row').nth(1).click({ button: 'right' })
    await expect(page.getByTestId('wallet-actions')).toBeVisible()
  } },
  { name: 'switcher-rename', url: '/__own-wallet?state=switcher', ready: 'wallet-switcher', act: async (page) => {
    await page.getByTestId('wallet-row').nth(0).click({ button: 'right' })
    await page.getByTestId('wallet-action-rename').click()
    await expect(page.getByTestId('wallet-name-input')).toBeVisible()
  } },
  { name: 'switcher-remove', url: '/__own-wallet?state=switcher', ready: 'wallet-switcher', act: async (page) => {
    await page.getByTestId('wallet-row').nth(1).click({ button: 'right' })
    await page.getByTestId('wallet-action-remove').click()
    await expect(page.getByTestId('remove-wallet-modal')).toBeVisible()
  } },
  { name: 'connect-sheet', url: '/__own-wallet?state=connect', ready: 'connect-methods' },
  { name: 'connect-qr', url: '/__own-wallet?state=connect-qr', ready: 'connect-methods' },
  { name: 'connect-page', url: '/__own-wallet?state=connect-page', ready: 'connect-methods' },
  { name: 'sign-review', url: '/__own-wallet?state=sign-review', ready: 'signing-sheet' },
  { name: 'sign-progress-1', url: '/__own-wallet?state=sign-progress-1', ready: 'wallet-signing-prompt' },
  { name: 'sign-progress-2', url: '/__own-wallet?state=sign-progress-2', ready: 'wallet-signing-prompt' },
  { name: 'sign-sending', url: '/__own-wallet?state=sign-sending', ready: 'signing-sheet' },
  { name: 'sign-error-rejected', url: '/__own-wallet?state=sign-error-rejected', ready: 'signing-sheet' },
  { name: 'sign-error-altered', url: '/__own-wallet?state=sign-error-altered', ready: 'signing-sheet' },
  { name: 'sign-error-timeout', url: '/__own-wallet?state=sign-error-timeout', ready: 'signing-sheet' },
]

async function mockNetwork(page: Page) {
  // Same answers as e2e/own-wallet.spec.ts: 250 USDT and 30 TRX for any address.
  await page.route(/trongrid\.io\//, (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^\//, '')
    const json = (body: unknown) => route.fulfill({ json: body })
    if (p === 'wallet/getblock' || p === 'wallet/getnowblock')
      return json({ blockID: `0000000003${'4a1b2c8a5f0e1d2c3b4a59687766554433221100ffeeddccbbaa99'.slice(0, 54)}`, block_header: { raw_data: { number: 55_200_556, timestamp: Date.now() } } })
    if (p === 'wallet/triggerconstantcontract' || p === 'wallet/triggersmartcontract')
      return json({ result: { result: true }, constant_result: [(250_000_000).toString(16).padStart(64, '0')], energy_used: 0 })
    if (p === 'wallet/getaccount')
      return json({ balance: 30_000_000 })
    if (p === 'wallet/getaccountresource' || p === 'wallet/getaccountnet')
      return json({ freeNetLimit: 600, freeNetUsed: 0 })
    if (p.startsWith('v1/accounts/') && p.includes('/transactions'))
      return json({ success: true, data: [] })
    if (p.startsWith('v1/accounts/'))
      return json({ success: true, data: [{ balance: 30_000_000, trc20: [] }] })
    return json({})
  })
  await page.route(/^https:\/\/localhost:\d+\/(?:undefined\/)?api\//, route => route.fulfill({ json: {} }))
  await page.route(url => !/^https?:\/\/localhost:\d+\//.test(url.toString()) && !/trongrid\.io/.test(url.toString()), route => route.abort())
}

async function capture(browser: Browser, baseURL: string, platform: keyof typeof PLATFORMS, theme: 'light' | 'dark', width: keyof typeof WIDTHS, shots: Shot[], web = false) {
  const context = await browser.newContext({
    ...PLATFORMS[platform],
    viewport: WIDTHS[width],
    colorScheme: theme,
    ignoreHTTPSErrors: true,
    baseURL,
    reducedMotion: 'no-preference',
  })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await mockNetwork(page)
  // Boot once so the Telegram mock and storage exist.
  await page.goto(web ? '/?web=1' : '/?web=0')
  for (const shot of shots) {
    await page.goto(shot.url)
    await expect(page.getByTestId(shot.ready).first()).toBeVisible({ timeout: 20_000 })
    await shot.act?.(page)
    await page.waitForTimeout(700)
    const dir = path.join(DIR!, shot.name)
    fs.mkdirSync(dir, { recursive: true })
    await page.screenshot({ path: path.join(dir, `${platform}-${theme}-${width}.png`) })
  }
  await context.close()
  return errors
}

// One test per variant, so `--workers=4` captures them in parallel.
for (const platform of ['ios', 'android'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const width of [390, 360] as const) {
      test(`own-wallet screenshots ${platform}-${theme}-${width}`, async ({ browser, baseURL }) => {
        test.skip(!DIR, 'set E2E_SHOTS_DIR')
        test.setTimeout(10 * 60_000)
        const shots = SHOTS.filter(s => !ONLY || ONLY.includes(s.name))
        const errors = await capture(browser, baseURL!, platform, theme, width, shots)
        fs.mkdirSync(path.join(DIR!, '_errors'), { recursive: true })
        fs.writeFileSync(path.join(DIR!, '_errors', `${platform}-${theme}-${width}.json`), JSON.stringify(errors, null, 2))
      })
    }
  }
}

test('own-wallet desktop web screenshots', async ({ browser, baseURL }) => {
  test.skip(!DIR, 'set E2E_SHOTS_DIR')
  for (const theme of ['light', 'dark'] as const) {
    const context = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', viewport: { width: 1280, height: 860 }, colorScheme: theme, ignoreHTTPSErrors: true, baseURL })
    const page = await context.newPage()
    await mockNetwork(page)
    await page.goto('/__own-wallet?web=1&state=connect-page')
    await expect(page.getByTestId('connect-methods')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(500)
    fs.mkdirSync(path.join(DIR!, 'web-desktop'), { recursive: true })
    await page.screenshot({ path: path.join(DIR!, 'web-desktop', `connect-${theme}.png`) })
    // WalletConnect on a computer: the QR code (gallery state; no project id in
    // dev). A fresh context: tma.js keeps the launch params of the tab.
    const qrContext = await browser.newContext({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', viewport: { width: 1280, height: 860 }, colorScheme: theme, ignoreHTTPSErrors: true, baseURL })
    const qrPage = await qrContext.newPage()
    await mockNetwork(qrPage)
    await qrPage.goto('/__own-wallet?web=1&state=connect-page-qr')
    await expect(qrPage.getByTestId('wc-pairing')).toBeVisible({ timeout: 20_000 })
    await qrPage.waitForTimeout(700)
    await qrPage.screenshot({ path: path.join(DIR!, 'web-desktop', `connect-qr-${theme}.png`) })
    await qrContext.close()
    await context.close()
  }
})
