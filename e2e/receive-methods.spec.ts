/**
 * Receive: each way in has its own screen (owner 2026-12-04: "where is request
 * via link? exchange, wallet, ask a friend and buy all lead to the address").
 * Request via link is first in the hub; From an exchange is a step guide with
 * the exchange's network label; From another wallet is the address with QR;
 * Buy USDT is an honest "coming soon" with two working alternatives. A created
 * link opens the payer's checkout (fixed amount and open amount).
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { clickMain, enterPin, mainButton, openScenario } from './helpers'

const SOCIAL = () => localStorage.setItem('flag.socialPayments', '1')

async function openReceiveSheet(page: Page) {
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
  await page.getByRole('button', { name: 'Receive', exact: true }).first().click()
  return page.getByRole('dialog')
}

/**
 * The link the request card copies. The mock API answers from MSW's service
 * worker (invisible to page.waitForResponse), so read it from Copy link.
 */
async function copiedLink(page: Page): Promise<string> {
  await page.evaluate(() => {
    const w = window as unknown as { __copied?: string }
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => {
      w.__copied = text
    }, readText: async () => w.__copied ?? '' } })
  })
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' }).first()).toBeVisible()
  return page.evaluate(() => (window as unknown as { __copied?: string }).__copied ?? '')
}

/** Types an amount on the shared keypad (named after the amount it takes). */
async function typeAmount(page: Page, keypad: string, digits: string) {
  const pad = page.getByRole('group', { name: keypad })
  for (const d of digits)
    await pad.getByRole('button', { name: d, exact: true }).click()
}

test.describe('with request links on', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(SOCIAL)
    await openScenario(page, 'funded', 'light')
    await enterPin(page)
  })

  test('hub: Request via link is the first, separate option', async ({ page }) => {
    const sheet = await openReceiveSheet(page)
    const options = sheet.locator('.walt-hub-option')
    await expect(options.first()).toContainText('Request via link')
    await expect(sheet.getByTestId('receive-request-link')).toContainText('New')
    await expect(sheet.getByTestId('receive-request-link')).toContainText('Send a link: they pay in one tap')
    for (const name of [/From an exchange/, /From another wallet/, /Buy USDT/])
      await expect(sheet.getByRole('button', { name })).toBeVisible()
    // "Ask a friend" is the request now, not a second address page.
    await expect(sheet.getByRole('button', { name: /^Ask a friend/ })).toHaveCount(0)
  })

  test('From an exchange: step guide, per-exchange network label, wrong-network warning', async ({ page }) => {
    const sheet = await openReceiveSheet(page)
    await sheet.getByRole('button', { name: /From an exchange/ }).click()
    await expect(page).toHaveURL(/method=exchange/)
    await expect(page.getByRole('heading', { name: 'Withdraw from an exchange' })).toBeVisible()
    const guide = page.getByTestId('exchange-guide')
    await expect(guide.getByText('Open Withdraw and choose USDT')).toBeVisible()
    await expect(guide.getByTestId('exchange-network')).toHaveText('Tron (TRC20)')
    await guide.getByRole('button', { name: 'Bybit' }).click()
    await expect(guide.getByTestId('exchange-network')).toHaveText('TRC20 (TRON)')
    await guide.getByRole('button', { name: 'OKX' }).click()
    await expect(guide.getByTestId('exchange-network')).toHaveText('USDT-TRC20 (TRON)')
    await expect(page.getByTestId('receive-steps')).toContainText('In OKX')
    await expect(page.getByTestId('exchange-warning')).toContainText('Wrong network = lost funds')
    await expect(guide.getByText(/minimum withdrawal/)).toBeVisible()
    // The address with Copy sits in step 3; no generic address card or QR on this screen.
    await expect(guide.getByTestId('exchange-address')).toHaveText(/^T[1-9A-HJ-NP-Za-km-z]{33}$/)
    await guide.getByRole('button', { name: 'Copy address' }).click()
    await expect(page.getByText('Address copied to clipboard.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your TRON address' })).toHaveCount(0)
    await expect(page.getByLabel('QR code of your address')).toHaveCount(0)
    // The live deposit watch still runs here.
    await expect(page.getByTestId('deposit-status')).toBeVisible()
  })

  test('From another wallet: the address with the QR open', async ({ page }) => {
    const sheet = await openReceiveSheet(page)
    await sheet.getByRole('button', { name: /From another wallet/ }).click()
    await expect(page.getByRole('heading', { name: 'Your TRON address' })).toBeVisible()
    await expect(page.getByLabel('QR code of your address')).toBeVisible()
    await expect(page.getByTestId('exchange-guide')).toHaveCount(0)
  })

  test('Buy USDT: not available, with Request via link and From an exchange', async ({ page }) => {
    const sheet = await openReceiveSheet(page)
    await sheet.getByRole('button', { name: /Buy USDT/ }).click()
    await expect(page).toHaveURL(/method=buy/)
    // BuyUsdtPage renders BuySoonPage embedded with the `buy.unavailable.*` copy.
    await expect(page.getByRole('heading', { name: 'Buying with a card isn\'t available yet' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Request via link/ })).toBeVisible()
    await expect(page.getByLabel('QR code of your address')).toHaveCount(0)
    await page.getByRole('button', { name: /From an exchange/ }).click()
    await expect(page.getByRole('heading', { name: 'Withdraw from an exchange' })).toBeVisible()
    // Replaced, not pushed: Back leaves Receive instead of returning to "coming soon".
    await page.goBack()
    await expect(page).not.toHaveURL(/\/receive/)
    await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
  })

  test('Buy USDT → Request via link opens the request form', async ({ page }) => {
    await page.evaluate(() => {
      window.history.pushState({}, '', '/receive?source=home&method=buy')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await page.getByRole('button', { name: /Request via link/ }).click()
    await expect(page).toHaveURL(/\/request$/)
    await expect(page.getByTestId('request-form')).toBeVisible()
  })
})

test('request via link: create → share state → the link opens the checkout', async ({ page, browser }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  const sheet = await openReceiveSheet(page)
  await sheet.getByRole('button', { name: /Request via link/ }).click()
  await expect(page.getByTestId('request-form')).toBeVisible()
  await typeAmount(page, 'Amount to request', '25')
  await clickMain(page, 'Create link', () => expect(page.getByTestId('request-created')).toBeVisible({ timeout: 1000 }))
  // The share state: Share to chat (Telegram share sheet) and Copy link.
  await expect(page.getByRole('heading', { name: 'Request ready' })).toBeVisible()
  await expect(mainButton(page)).toHaveText('Share to chat')
  const link = await copiedLink(page)

  // The payer opens the link: the Mini App launches with startapp=pay_<id>.
  const startapp = new URL(link).searchParams.get('startapp')!
  expect(startapp).toBe('pay_MockReq001')
  const payer = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await payer.addInitScript(SOCIAL)
  await openScenario(payer, 'funded', 'light', { startapp })
  await enterPin(payer)
  // Straight into the checkout after the passcode (no detour via Home).
  await expect(payer).toHaveURL(/\/request\/MockReq001/)
  const checkout = payer.getByTestId('pay-checkout')
  await expect(checkout).toBeVisible()
  await expect(checkout.getByTestId('pay-amount')).toHaveText('25')
  await expect(mainButton(payer)).toHaveText('Pay 25 USDT')
  await payer.close()
})

test('open request: no amount → "Any amount" → the payer chooses it in the checkout', async ({ page, browser }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await page.evaluate(() => {
    window.history.pushState({}, '', '/request')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByTestId('request-form')).toBeVisible()
  await expect(page.getByText('Optional. Leave it empty and the payer chooses')).toBeVisible()
  await clickMain(page, 'Create link', () => expect(page.getByTestId('request-created')).toBeVisible({ timeout: 1000 }))
  await expect(page.getByTestId('request-any-amount')).toHaveText('Any amount')
  // The mock issues this id only for a request sent without an amount.
  const startapp = new URL(await copiedLink(page)).searchParams.get('startapp')!
  expect(startapp).toBe('pay_MockOpen01')

  const payer = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await payer.addInitScript(SOCIAL)
  await openScenario(payer, 'funded', 'light', { startapp })
  await enterPin(payer)
  await expect(payer.getByTestId('pay-open-amount')).toBeVisible()
  await typeAmount(payer, 'Amount to send', '5')
  await clickMain(payer, 'Continue', () => expect(payer.getByTestId('pay-checkout')).toBeVisible({ timeout: 1000 }))
  await expect(payer.getByTestId('pay-amount')).toHaveText('5')
  await expect(mainButton(payer)).toHaveText('Pay 5 USDT')
  // The payer can go back and change it before paying.
  await payer.getByTestId('pay-change-amount').click()
  await expect(payer.getByTestId('pay-open-amount')).toBeVisible()
  await payer.close()
})

test('with request links off: Ask a friend shares the address (fallback)', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  const sheet = await openReceiveSheet(page)
  await expect(sheet.getByRole('button', { name: /Request via link/ })).toHaveCount(0)
  await sheet.getByRole('button', { name: /Ask a friend/ }).click()
  await expect(page).toHaveURL(/method=friend/)
  await expect(page.getByRole('heading', { name: 'Your TRON address' })).toBeVisible()
  await expect(page.getByTestId('receive-steps')).toContainText('Share your address')
})

test('an expired request link shows "expired" and nothing to pay', async ({ page }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await page.evaluate(() => {
    window.history.pushState({}, '', '/request/MockExpir1')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByTestId('pay-expired')).toContainText('This request has expired')
  await expect(page.getByTestId('pay-checkout')).toHaveCount(0)
})

test('an expired request opened from its link: the checkout says expired, nothing to pay', async ({ page }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light', { startapp: 'pay_MockExpir1' })
  await enterPin(page)
  await expect(page.getByTestId('pay-expired')).toContainText('This request has expired')
  await expect(page.getByTestId('pay-checkout')).toHaveCount(0)
})

test('request link, app locked: the start param survives the passcode → checkout with amount and note', async ({ page }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light', { startapp: 'pay_MockReq001' })
  // Locked: the passcode screen comes first, the checkout right after it.
  await expect(page.getByTestId('pay-checkout')).toHaveCount(0)
  // Home must never paint between the passcode and the checkout.
  let homeSeen = false
  await page.exposeFunction('__homeSeen', () => {
    homeSeen = true
  })
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="pay-checkout"]'))
        return
      if (document.body.textContent?.includes('1,250.75 USDT'))
        (window as unknown as { __homeSeen: () => void }).__homeSeen()
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  await enterPin(page)
  const checkout = page.getByTestId('pay-checkout')
  await expect(checkout).toBeVisible()
  await expect(page).toHaveURL(/\/request\/MockReq001$/)
  expect(homeSeen).toBe(false)
  await expect(checkout.getByTestId('pay-amount')).toHaveText('25')
  await expect(checkout.getByTestId('pay-amount-usd')).toHaveText('≈ $25.00')
  await expect(checkout.getByText('Dinner on Friday')).toBeVisible()
  // Pay goes to the standard confirm (the passcode), nothing is sent before it.
  await clickMain(page, 'Pay 25 USDT', () => expect(page.getByRole('heading', { name: 'Enter passcode' })).toBeVisible({ timeout: 1500 }))
})

test('request link that does not exist: the full page says so, with Try again', async ({ page }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light', { startapp: 'pay_MockGone01' })
  await enterPin(page)
  await expect(page.getByTestId('pay-not-found')).toContainText('Could not open this request')
})

test('request link while the app is already open and unlocked: the relaunch asks the passcode once, then the checkout', async ({ page }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
  // Telegram relaunches the Mini App from the link's button: same session, new launch URL.
  await page.goto('/?scenario=funded&theme=light&panel=0&platform=ios&startapp=pay_MockReq001')
  // A web_app button relaunches the webview: it is locked again, and the param must survive the passcode.
  await expect(page.getByRole('heading', { name: 'Enter passcode' })).toBeVisible()
  await expect(page.getByTestId('pay-checkout')).toHaveCount(0)
  await enterPin(page)
  const checkout = page.getByTestId('pay-checkout')
  await expect(checkout).toBeVisible()
  await expect(checkout.getByTestId('pay-amount')).toHaveText('25')
  await expect(checkout.getByText('Dinner on Friday')).toBeVisible()
})

test('requests off: Buy USDT → Ask a friend replaces the buy page (Back leaves Receive)', async ({ page }) => {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  const sheet = await openReceiveSheet(page)
  await sheet.getByRole('button', { name: /Buy USDT/ }).click()
  // Same fallback body, embedded: the buy screen's own "not available" headline.
  await expect(page.getByRole('heading', { name: 'Buying with a card isn\'t available yet' })).toBeVisible()
  await expect(page.getByRole('button', { name: /From an exchange/ })).toBeVisible()
  await page.getByRole('button', { name: /Ask a friend/ }).click()
  await expect(page).toHaveURL(/method=friend/)
  await page.goBack()
  await expect(page).not.toHaveURL(/\/receive/)
})

test('request form: a typed 0 is not an open request', async ({ page }) => {
  await page.addInitScript(SOCIAL)
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await page.evaluate(() => {
    window.history.pushState({}, '', '/request')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await typeAmount(page, 'Amount to request', '0')
  await expect(page.getByText('At least 0.01 USDT, or leave it empty')).toBeVisible()
  await expect(mainButton(page)).not.toHaveAttribute('data-active', 'true')
})
