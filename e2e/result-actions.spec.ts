/**
 * Transaction result: what the screen offers besides "Done" (send-flow spec:
 * a submitted transfer links to the explorer and can be shared; an unknown
 * outcome sends the user to the history instead of a second send).
 *
 * `result-states.spec.ts` covers the pop and "Share receipt", `result-chain.spec.ts`
 * the chain's own verdicts, `exchange.spec.ts` the exchange "Check history"
 * label. This file asserts the two actions themselves: where Explorer points and
 * that Share hands the transaction to Telegram, and that "Check history" lands
 * on the token's history rather than only being labelled that way.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, gotoPath, openScenario } from './helpers'

const TXID = 'ab'.repeat(32)
const mainPill = (page: Page) => page.locator('[data-bottom-action=main]:visible').last()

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

async function openResult(page: Page, path: string, extra: Record<string, string> = {}) {
  await openScenario(page, 'funded', 'light', extra)
  await enterPin(page)
  await gotoPath(page, path)
}

test('a submitted transfer offers the explorer and Share, and Share hands over this transaction', async ({ page }) => {
  // `txstatus=pending`: the transaction never settles, so the sending frame is stable.
  await openResult(page, `/transaction-result/${TXID}?status=submitted&kind=transfer&token=USDT`, { txstatus: 'pending' })
  await expect(page.getByRole('heading', { name: 'Sending…', exact: true })).toBeVisible()

  // Explorer goes to this transaction on Tronscan, in a new tab (it leaves the app).
  const explorer = page.getByRole('link', { name: /Explorer/ })
  await expect(explorer).toBeVisible()
  await expect(explorer).toHaveAttribute('href', new RegExp(`tronscan\\.org/#/transaction/${TXID}$`))
  await expect(explorer).toHaveAttribute('target', '_blank')
  await expect(explorer).toHaveAttribute('rel', /noreferrer/)

  // Share shares this transaction, not a generic app link.
  const events = await recordTelegramEvents(page)
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await expect.poll(() => events.length, { message: 'Share did not open Telegram\'s share sheet' }).toBeGreaterThan(0)
  const share = events.find(e => e.event === 'web_app_open_tg_link' && e.data?.includes('/share/url'))
  expect(share, `no Telegram share sheet was opened: ${JSON.stringify(events)}`).toBeDefined()
  expect(decodeURIComponent(share!.data!), 'the shared link is not this transaction').toContain(TXID)
})

test('once the chain confirms, the result keeps the explorer entry and offers the receipt instead of a link share', async ({ page }) => {
  await openResult(page, `/transaction-result/${TXID}?status=submitted&kind=transfer&token=USDT`)
  // The mock chain confirms a few seconds after the first status poll.
  await expect(page.getByRole('heading', { name: 'Sent', exact: true })).toBeVisible({ timeout: 40_000 })

  await expect(page.getByRole('link', { name: /Explorer/ })).toHaveAttribute('href', new RegExp(`tronscan\\.org/#/transaction/${TXID}$`))
  // A confirmed transfer is celebrated and shared as a receipt; its only way on is Done.
  await expect(mainPill(page)).toHaveText('Done')
  await expect(page.getByRole('button', { name: 'Share receipt' })).toBeVisible()
})

test('an unknown outcome sends the user to the history, not into a second send', async ({ page }) => {
  // No txid: nothing to resolve on the relay, so the screen stays in this state.
  await openResult(page, '/transaction-result/no-txid?status=unknown&kind=transfer&token=USDT')
  await expect(page.getByText(/may already be sent/i).first()).toBeVisible()

  const pill = mainPill(page)
  await expect(pill).toHaveText('Check history')
  await pill.click()

  // The history of the token that was sent, not Home and not a fresh transfer.
  await expect(page).toHaveURL(/\/transactions\/USDT/)
  await expect(page.getByTestId('asset-history')).toBeVisible()
})
