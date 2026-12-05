/**
 * Receive, the address page a user lives on when someone has to pay them: the
 * active wallet's address, the QR, "Copy address" and "Share address"
 * (wallet-ui spec: "Receive is opened from anywhere else" — the address and QR).
 *
 * `receive-flow.spec.ts` / `receive-methods.spec.ts` cover which method leads to
 * which screen; this file covers what the address page itself does. The copy and
 * share assertions read what actually left the app (clipboard, Telegram share
 * payload), so they fail if the wired action stops copying or sharing the
 * address.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, gotoPath, mockAddresses, openScenario } from './helpers'

interface TgEvent { event: string, data?: string }

/** Records what the app posts to Telegram (the share sheet is an event, not a DOM node). */
async function recordTelegramEvents(page: Page): Promise<TgEvent[]> {
  const events: TgEvent[] = []
  await page.exposeFunction('__tgEvent', (event: string, data?: string) => {
    events.push({ event, data })
  })
  await page.evaluate(() => {
    const proxy = window.TelegramWebviewProxy!
    const original = proxy.postEvent.bind(proxy)
    proxy.postEvent = (event: string, data?: string) => {
      ;(window as unknown as { __tgEvent: (e: string, d?: string) => void }).__tgEvent(event, data)
      original(event, data)
    }
  })
  return events
}

/** Replaces the clipboard so the test reads what the app wrote (headless has no permission prompt). */
async function stubClipboard(page: Page) {
  await page.evaluate(() => {
    const store = window as unknown as { __copied?: string }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          store.__copied = text
        },
        readText: async () => store.__copied ?? '',
      },
    })
  })
}

const copied = (page: Page) => page.evaluate(() => (window as unknown as { __copied?: string }).__copied)

async function openAddressPage(page: Page, method: 'wallet' | 'friend' = 'wallet') {
  await openScenario(page, 'funded', 'light')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()
  await gotoPath(page, `/receive?method=${method}`)
  await expect(page.getByRole('heading', { name: 'Your TRON address' })).toBeVisible()
}

test('the address page shows the active wallet\'s own address, with the QR open', async ({ page }) => {
  await openAddressPage(page)
  const { wallet } = await mockAddresses(page)
  // The full address is on screen (selectable), not a shortened one.
  await expect(page.getByText(wallet, { exact: true })).toBeVisible()
  await expect(page.getByLabel('QR code of your address')).toBeVisible()
})

test('Copy address puts that address on the clipboard and says so', async ({ page }) => {
  await openAddressPage(page)
  const { wallet } = await mockAddresses(page)
  await stubClipboard(page)
  expect(await copied(page)).toBeUndefined()

  await page.getByRole('button', { name: 'Copy address' }).click()
  // Nothing else is on the clipboard: the address the payer needs, exactly.
  await expect.poll(() => copied(page), { message: 'the address was not copied' }).toBe(wallet)
  await expect(page.getByText('Address copied to clipboard.')).toBeVisible()
})

test('the QR toggle hides the code and brings it back', async ({ page }) => {
  await openAddressPage(page)
  const qr = page.getByLabel('QR code of your address')
  await expect(qr).toBeVisible()

  await page.getByRole('button', { name: 'Hide QR code' }).click()
  await expect(qr).toHaveCount(0)
  // The address itself stays: hiding the code must not take the way to pay with it.
  const { wallet } = await mockAddresses(page)
  await expect(page.getByText(wallet, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Show QR code' }).click()
  await expect(qr).toBeVisible()
})

test('Share address opens Telegram\'s share sheet carrying the address', async ({ page }) => {
  await openAddressPage(page)
  const events = await recordTelegramEvents(page)
  const { wallet } = await mockAddresses(page)

  await page.getByRole('button', { name: 'Share address' }).click()
  await expect.poll(() => events.length, { message: 'nothing was shared' }).toBeGreaterThan(0)
  const share = events.find(e => e.event === 'web_app_open_tg_link' && e.data?.includes('/share/url'))
  expect(share, `no Telegram share sheet was opened: ${JSON.stringify(events)}`).toBeDefined()
  expect(decodeURIComponent(share!.data!), 'the share does not carry the address').toContain(wallet)
})

test('a friend gets the address from the "Ask a friend" step too', async ({ page }) => {
  // Requests off (the default): Ask a friend falls back to sharing the address.
  await openAddressPage(page, 'friend')
  const events = await recordTelegramEvents(page)
  const { wallet } = await mockAddresses(page)

  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await expect.poll(() => events.length, { message: 'nothing was shared' }).toBeGreaterThan(0)
  const share = events.find(e => e.event === 'web_app_open_tg_link' && e.data?.includes('/share/url'))
  expect(share, `no Telegram share sheet was opened: ${JSON.stringify(events)}`).toBeDefined()
  expect(decodeURIComponent(share!.data!), 'the friend does not receive the address').toContain(wallet)
})
