/**
 * Activity: the controls that decide which transfers the list shows (wallet-ui
 * spec, "Activity is one merged money list" — a search by name, address, amount or
 * hash, four segments, the sent payment requests stepping aside while a query is
 * active, and the `?token=` chip an asset page opens).
 *
 * `activity.spec.ts` owns paging, the detail sheet and the requests section;
 * this file owns "what does Activity show when I narrow it". Every assertion is
 * about rows appearing or disappearing, never about markup.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { awaitBalances, enterPin, gotoPath, openScenario, openTab } from './helpers'

const rows = (page: Page) => page.getByTestId('activity-list').getByRole('button')
const bar = (page: Page) => page.getByTestId('activity-bar')
const tokenChip = (page: Page) => page.getByTestId('activity-token-chip')

async function openActivity(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await openTab(page, 'Activity')
  await expect(rows(page).first()).toBeVisible()
}

async function openSearch(page: Page) {
  await page.getByRole('button', { name: 'Search' }).click()
  const field = page.getByTestId('activity-search')
  await expect(field).toBeVisible()
  return field
}

test('a search by amount narrows the list to that transfer, and clearing it brings the list back', async ({ page }) => {
  await openActivity(page)
  const all = await rows(page).count()
  expect(all).toBeGreaterThan(3)

  const field = await openSearch(page)
  await field.fill('25')
  // The query reaches the list as a result, not as a spinner: fewer rows, all matching.
  await expect.poll(() => rows(page).count(), { message: 'the list was not narrowed by the amount' }).toBeLessThan(all)
  for (const text of await rows(page).allTextContents())
    expect(text, 'a row that does not carry the searched amount was kept').toContain('25 USDT')

  await field.fill('')
  // The whole list is back (it may even load the next page: the sentinel re-arms).
  await expect.poll(() => rows(page).count(), { message: 'clearing the query did not restore the list' }).toBeGreaterThanOrEqual(all)
  await expect(rows(page).filter({ hasText: '25 USDT' })).not.toHaveCount(0)
})

test('a search by counterparty address finds every transfer with that address, and nobody else', async ({ page }) => {
  await openActivity(page)
  const { contacts } = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses)
  const field = await openSearch(page)

  /** The rows the list shows right now, once they all belong to `contact`. */
  async function only(contact: string) {
    const prefix = `${contact.slice(0, 4)}…`
    await expect.poll(async () => {
      const texts = await rows(page).allTextContents()
      return texts.length > 0 && texts.every(text => text.startsWith(prefix))
    }, { message: `the address search kept rows of another counterparty (${contact})` }).toBe(true)
    const texts = await rows(page).allTextContents()
    expect(texts.length, 'the address search showed a single row: not a filter test').toBeGreaterThan(1)
    for (const text of texts)
      expect(text.startsWith(prefix), `a row from another counterparty was kept: ${text}`).toBe(true)
  }

  await field.fill(contacts[0].slice(0, 10))
  await only(contacts[0])

  // Another seeded address matches a different set (the filter is not a no-op).
  await field.fill(contacts[2].slice(0, 10))
  await only(contacts[2])
})

test('a query that matches nothing says so, and "Show all" brings the whole list back', async ({ page }) => {
  await openActivity(page)
  // Load every page first: with more to load the empty state offers "Show older"
  // instead, and this test is about the other way out.
  const before = await rows(page).count()
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 1e6))
  await expect.poll(() => rows(page).count()).toBeGreaterThan(before)
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 1e6))
  await expect(page.getByTestId('activity-end')).toBeVisible()
  const all = await rows(page).count()
  const field = await openSearch(page)

  await field.fill('zzzz-no-such-transfer')
  await expect(page.getByRole('heading', { name: 'No matches' })).toBeVisible()
  await expect(page.getByText('Try a name, an address, an amount or a hash.')).toBeVisible()
  await expect(rows(page)).toHaveCount(0)

  // The way out is not a dead end: one tap clears the query and restores the rows.
  await page.getByRole('button', { name: 'Show all' }).click()
  await expect.poll(() => rows(page).count(), { message: '"Show all" did not restore the list' }).toBe(all)
  await expect(page.getByRole('heading', { name: 'No matches' })).toHaveCount(0)
})

test('the sent payment requests step aside while a query is active and come back when it is cleared', async ({ page }) => {
  await openActivity(page)
  const section = page.getByTestId('activity-sent-requests')
  await expect(section).toBeVisible()

  const field = await openSearch(page)
  // A query filters the transfers: the requests above them would be noise.
  await field.fill('25')
  await expect(section).toHaveCount(0)

  await field.fill('')
  await expect(section).toBeVisible()
})

test('the segments narrow the list, and a query survives switching segments', async ({ page }) => {
  await openActivity(page)
  const sent = bar(page).getByRole('tab', { name: 'Sent' })
  const received = bar(page).getByRole('tab', { name: 'Received' })

  await sent.click()
  await expect(sent).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => rows(page).count()).toBeGreaterThan(0)
  for (const text of await rows(page).allTextContents())
    expect(text, 'the Sent segment kept a received transfer').toContain('Sent ·')

  await received.click()
  await expect(received).toHaveAttribute('aria-pressed', 'true')
  await expect(sent).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => rows(page).count()).toBeGreaterThan(0)
  for (const text of await rows(page).allTextContents())
    expect(text, 'the Received segment kept a sent transfer').toContain('Received ·')

  // A query typed before the segment change is still applied after it (not reset).
  await bar(page).getByRole('tab', { name: 'All' }).click()
  const field = await openSearch(page)
  await field.fill('25')
  await expect.poll(() => rows(page).count()).toBe(1)
  // The matching row is a sent one: this segment has nothing to show, and says so.
  await bar(page).getByRole('tab', { name: 'Received' }).click()
  await expect(field).toHaveValue('25')
  await expect(rows(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'No matches' })).toBeVisible()
  // Back to the segment the transfer lives in: the query was never dropped.
  await bar(page).getByRole('tab', { name: 'All' }).click()
  await expect(field).toHaveValue('25')
  await expect.poll(() => rows(page).count()).toBe(1)
})

test('the asset page\'s "See all" opens Activity narrowed to that token, and the chip widens it again', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  // The asset page reads the store, not Home's pixels.
  await awaitBalances(page, { USDT: 1250.75 })
  await gotoPath(page, '/transactions/USDT')
  await expect(page.getByTestId('asset-history')).toBeVisible()

  await page.getByRole('link', { name: /See all/ }).first().click()
  await expect(page).toHaveURL(/\/activity\?token=USDT/)
  await expect(rows(page).first()).toBeVisible()

  // The chip names the narrowing, and the list really is one token: TRX transfers
  // (the mock seeds several) are not in it.
  await expect(tokenChip(page)).toContainText('Only USDT')
  const narrowed = await rows(page).allTextContents()
  expect(narrowed.length).toBeGreaterThan(3)
  for (const text of narrowed)
    expect(text, `a TRX transfer survived the USDT narrowing: ${text}`).toContain('USDT')
  // Sent requests belong to the whole page, not to a token: they step aside here.
  await expect(page.getByTestId('activity-sent-requests')).toHaveCount(0)

  // The chip's own control clears the narrowing, and TRX transfers appear.
  await tokenChip(page).click()
  await expect(tokenChip(page)).toHaveCount(0)
  await expect.poll(async () => (await rows(page).allTextContents()).some(text => text.includes('TRX')), {
    message: 'clearing the token chip did not widen the list',
  }).toBe(true)
  // With the narrowing gone the requests section is back.
  await expect(page.getByTestId('activity-sent-requests')).toBeVisible()
})
