/**
 * Keep-list guards (docs/design/system/KEEP-LIST.md): motion. Cheap DOM checks in mock mode.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from '../helpers'

const USDT_ROW = /^Dollars, 1,250\.75 USDT/

test.describe('M1: coin morph Home → asset page', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  test('same transition name on both ends, navigation through startViewTransition or the layoutId fallback', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __vtCalls: number }
      w.__vtCalls = 0
      const doc = document as unknown as { startViewTransition?: (cb: () => unknown) => unknown }
      const orig = doc.startViewTransition?.bind(document)
      if (orig) {
        doc.startViewTransition = (cb: () => unknown) => {
          w.__vtCalls++
          return orig(cb)
        }
      }
    })
    await openScenario(page, 'funded', 'light')
    await enterPin(page)
    const hasVT = await page.evaluate(() => 'startViewTransition' in document)
    const homeCoin = page.locator('[data-coin="coin-usdt"]').first()
    await expect(homeCoin).toBeVisible()
    if (hasVT)
      expect(await homeCoin.evaluate(el => getComputedStyle(el).getPropertyValue('view-transition-name'))).toBe('coin-usdt')
    else
      await expect(page.locator('[data-coin-layout="coin-usdt"]').first()).toBeAttached()

    await page.getByRole('button', { name: USDT_ROW }).click()
    await expect(page).toHaveURL(/\/transactions\/USDT/)
    const heroCoin = page.locator('[data-coin="coin-usdt"]').first()
    await expect(heroCoin).toBeVisible()
    if (hasVT) {
      expect(await heroCoin.evaluate(el => getComputedStyle(el).getPropertyValue('view-transition-name'))).toBe('coin-usdt')
      expect(await page.evaluate(() => (window as unknown as { __vtCalls: number }).__vtCalls)).toBeGreaterThan(0)
    }
    else {
      await expect(page.locator('[data-coin-layout="coin-usdt"]').first()).toBeAttached()
    }
  })

  test('without the View Transitions API the layoutId fallback renders', async ({ page }) => {
    await page.addInitScript(() => {
      delete (Document.prototype as unknown as { startViewTransition?: unknown }).startViewTransition
    })
    await openScenario(page, 'funded', 'light')
    await enterPin(page)
    await expect(page.locator('[data-coin-layout="coin-usdt"]').first()).toBeAttached()
    await page.getByRole('button', { name: USDT_ROW }).click()
    await expect(page).toHaveURL(/\/transactions\/USDT/)
    await expect(page.locator('[data-coin-layout="coin-usdt"]').first()).toBeAttached()
  })
})

/**
 * M2: screens move with navigateForward / navigateBack. Bare `navigate()` from
 * wouter in src/pages and src/widgets is a ratchet: today's call sites (redirects,
 * replace-navigation, tab switches) are listed; a new one fails this test.
 */
const BARE_NAVIGATE_BASELINE: Record<string, number> = {
  // Redirects, replace-navigation and tab switches (tabs swap without a push transition).
  'src/pages/(app)/(onboarding)/OnboardingPage.tsx': 1,
  'src/pages/(app)/(passcode)/PasscodeStartupPage.tsx': 1,
  'src/pages/(app)/(settings)/AddToHomePage.tsx': 1,
  'src/pages/(wallet)/(backup)/BackupMnemonic.tsx': 1,
  'src/pages/(wallet)/(backup)/BackupPrivateKey.tsx': 1,
  'src/pages/(wallet)/(transaction)/TransactionListPage.tsx': 1,
  'src/pages/(wallet)/(transaction)/TransactionResultPage.tsx': 5,
  // The no-wallet guard: `!wallet` -> replace to /wallet-setup, in an effect, on the
  // same render the page returns null (BuyUsdtPage.tsx:317-318). There is no page to
  // push from (a push would slide an empty shell out for 350 ms) and the replace is
  // deliberate — the buy page the user was never allowed to see must not be reachable
  // with Back. Same call, same treatment, as PasscodeStartupPage.tsx:34 and
  // ReceivePage.tsx:88 (the same guard on the receive address page).
  'src/pages/(wallet)/receive/BuyUsdtPage.tsx': 1,
  'src/pages/(wallet)/receive/ReceivePage.tsx': 2,
  'src/pages/(wallet)/setup/(wallet-creation)/SeedPhraseConfirmationPage.tsx': 2,
  'src/pages/(wallet)/setup/(wallet-creation)/SeedPhrasePage.tsx': 1,
  'src/pages/(wallet)/setup/(wallet-creation)/WalletCustomizationPage.tsx': 1,
  'src/pages/Batch/BatchBySlugPage.tsx': 1,
  'src/widgets/send/ui/SendFlow.tsx': 1,
  'src/widgets/tab-bar/TabBar.tsx': 1,
  'src/widgets/wallet-home/ui/WalletHome.tsx': 2,
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : []
  })
}

test('M2: no new bare navigate() in screens', () => {
  const counts: Record<string, number> = {}
  for (const file of [...walk('src/pages'), ...walk('src/widgets')]) {
    const src = readFileSync(file, 'utf8')
    if (!/from 'wouter\/use-browser-location'|useLocation\(\)/.test(src))
      continue
    const n = (src.match(/(?<![\w.])navigate\(/g) ?? []).length
    if (n)
      counts[file] = n
  }
  const grown = Object.entries(counts).filter(([f, n]) => n > (BARE_NAVIGATE_BASELINE[f] ?? 0))
  expect(grown, 'use navigateForward/navigateBack (shared/lib/motion) instead of navigate()').toEqual([])
})

test('M3: the Home balance rolls with NumberFlow', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT')).toBeVisible()
  await expect(page.locator('number-flow-react').first()).toBeAttached()
})

/**
 * M11 (owner 2026-12-04): the OS reduce-motion / reduce-transparency settings are
 * ignored. The suite runs with reducedMotion: 'reduce' (playwright.config.ts);
 * Chromium also gets prefers-reduced-transparency emulated. The tab bar must
 * still be a blurred, rounded capsule, fully inside the viewport, with the
 * concentric active pill.
 */
test('M11: tab bar is a glass capsule inside the viewport under OS reduce settings', async ({ page, browserName }) => {
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-reduced-transparency', value: 'reduce' }] })
  }
  for (const safe of [0, 34]) {
    await openScenario(page, 'funded', 'dark')
    if (safe)
      await page.evaluate(s => document.documentElement.style.setProperty('--tg-viewport-safe-area-inset-bottom', `${s}px`), safe)
    await enterPin(page)
    const bar = page.locator('[data-tabbar] [role=list]')
    await expect(bar).toBeVisible()
    const style = await bar.evaluate((el) => {
      const c = getComputedStyle(el)
      return { radius: Number.parseFloat(c.borderTopLeftRadius), bottomRadius: Number.parseFloat(c.borderBottomRightRadius), blur: c.backdropFilter || c.getPropertyValue('-webkit-backdrop-filter') }
    })
    expect(style.radius).toBeGreaterThanOrEqual(24)
    expect(style.bottomRadius).toBeGreaterThanOrEqual(24)
    if (browserName === 'chromium')
      expect(style.blur).not.toBe('none')
    const box = (await bar.boundingBox())!
    const vp = page.viewportSize()!
    expect(box.x).toBeGreaterThanOrEqual(16)
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width - 16)
    expect(box.height).toBe(60)
    // Floats 8 above the safe area, all four corners on screen.
    expect(Math.round(vp.height - (box.y + box.height))).toBe(8 + safe)
    const pill = (await page.locator('.ds-tab-active').boundingBox())!
    expect(pill.height).toBe(52)
    expect(Math.round(pill.y - box.y)).toBe(4)
    expect(Math.round(pill.x - box.x)).toBe(4)
  }
})
