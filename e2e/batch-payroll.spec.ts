/**
 * Payroll, the client-only part (BATCH-RESEARCH): the parser and its fixes
 * (paste from a sheet, duplicates, invalid lines, the 100-recipient limit),
 * saved lists in Telegram CloudStorage, repeating a previous batch, and the
 * local report export. The money path (review → sign → send → retry) is
 * covered by e2e/batch.spec.ts.
 */
import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { awaitBalances, clickMain, enterPin, gotoPath, mainButton, mockAddresses, openScenario, sheetPrimary } from './helpers'

async function openPayroll(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75, TRX: 42.5 })
  await gotoPath(page, '/prepare-batch')
  await expect(page.getByTestId('batch-prepare')).toBeVisible()
}

async function pasteRows(page: Page, text: string) {
  await page.getByTestId('batch-src-paste').click()
  await page.getByTestId('batch-paste').fill(text)
  await sheetPrimary(page).click()
  await expect(page.getByTestId('batch-paste')).toHaveCount(0)
}

const summary = (page: Page) => expect(page.getByTestId('batch-summary'))

test('paste from a spreadsheet: separators, duplicate merged, invalid skipped, review total', async ({ page }) => {
  await openPayroll(page)
  const { contacts: [a, b] } = await mockAddresses(page)
  await pasteRows(page, [
    `${a}\t10\tAnna`,
    `${a}\t10`,
    `${b}\t25,50\tBob\tbonus`,
    'TNNotATronAddress\t5',
  ].join('\n'))

  await expect(page.getByTestId('batch-row')).toHaveCount(4)
  await expect(page.locator('[data-testid=batch-row][data-invalid]')).toHaveCount(1)
  // 3 readable rows: the duplicate and the decimal comma are both valid.
  await summary(page).toContainText('3 recipients')

  // Two lines for the same address become one of 10 + 10.
  await page.getByTestId('batch-merge').click()
  await expect(page.getByTestId('batch-row')).toHaveCount(3)
  await expect(page.getByText('Duplicate')).toHaveCount(0)
  await summary(page).toContainText('2 recipients')

  // The bad line is dropped, not silently sent.
  await page.getByTestId('batch-skip-invalid').click()
  await expect(page.getByTestId('batch-row')).toHaveCount(2)
  await expect(mainButton(page)).toHaveText('Review 2 transfers')
  // clickMain: the pill's handler is re-bound after the label changes, so an early tap can miss.
  await clickMain(page, 'Review 2 transfers', () => expect(page).toHaveURL(/create-batch/, { timeout: 1000 }))
  // 10 + 10 + 25.50 reached the review intact.
  await expect(mainButton(page)).toHaveText(/Send 45\.5 USDT/)
})

test('saved list: save it, start over, and pick it again from Saved lists', async ({ page, browserName }) => {
  // Known limitation (Firefox only): the save-list sheet's action pill never reports a stable
  // bounding box there (something keeps re-animating it), so Playwright cannot tap it. The
  // flow itself is covered on Chromium, which is what CI runs.
  test.skip(browserName === `firefox`, `Firefox: the save-list sheet pill never becomes stable`)
  await openPayroll(page)
  const { contacts: [a, b] } = await mockAddresses(page)
  await pasteRows(page, [`${a}\t12.5\tAnna`, `${b}\t7\tBob`].join('\n'))
  await summary(page).toContainText('2 recipients')

  await page.getByTestId('batch-save-list').click()
  await page.getByLabel('List name').fill('Team payroll')
  const savePill = page.getByTestId('sheet-actions').getByRole('button', { name: 'Save list' })
  await expect(savePill).toHaveAttribute('data-active', 'true')
  await savePill.click()
  await expect(page.getByText(/List saved/i).first()).toBeVisible()
  // CloudStorage holds it (mock keeps CloudStorage in localStorage).
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.endsWith(':pl_index'))!
    return localStorage.getItem(key) ?? ''
  })
  expect(stored).toContain('Team payroll')

  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByTestId('batch-row')).toHaveCount(0)
  await expect(page.getByText('Saved lists').first()).toBeVisible()
  await page.getByRole('button', { name: /Team payroll/ }).click()
  await expect(page.getByTestId('batch-row')).toHaveCount(2)
  await expect(page.getByText('Anna')).toBeVisible()
  await expect(page.getByText('Bob')).toBeVisible()
  await summary(page).toContainText('2 recipients')
})

test('repeat a previous batch and download the template', async ({ page }) => {
  await openPayroll(page)

  // The sample file is generated in the client and saved through a Blob link.
  const download = page.waitForEvent('download')
  await page.getByTestId('batch-template').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('gasless-batch-sample.csv')
  const text = readFileSync((await file.path())!, 'utf8')
  expect(text.split(/\r?\n/)[0]).toBe('address;amount;name;note')

  // The mock's last batch: 10 + 20 + 30 USDT for the three known contacts.
  const repeat = page.getByTestId('batch-src-repeat').first()
  await expect(repeat).toContainText('60 USDT')
  await repeat.click()
  await expect(page.getByTestId('batch-row')).toHaveCount(3)
  await summary(page).toContainText('3 recipients')
})

test('a batch over the 100-recipient limit says so and cannot be reviewed', async ({ page }) => {
  await openPayroll(page)
  const { contacts: [a] } = await mockAddresses(page)
  await pasteRows(page, Array.from({ length: 101 }, () => `${a}\t1`).join('\n'))
  await expect(page.getByTestId('batch-row')).toHaveCount(101)
  await expect(mainButton(page)).toHaveText('At most 100 per batch')
  await expect(mainButton(page)).toHaveAttribute('data-active', 'false')
})

test('by hand: your own address is refused before anything is sent', async ({ page }) => {
  await openPayroll(page)
  const { wallet } = await mockAddresses(page)
  await page.getByTestId('batch-src-manual').click()
  await page.getByTestId('batch-edit-address').fill(wallet)
  await page.getByTestId('batch-edit-amount').fill('5')
  await sheetPrimary(page).click()

  const row = page.locator('[data-testid=batch-row][data-invalid]')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('This is your own address')
  // Nothing can be sent while it is invalid.
  await expect(mainButton(page)).toHaveText(/Fix or skip 1 row/)
  await expect(mainButton(page)).toHaveAttribute('data-active', 'false')
})

test('batch list and one batch: statuses, filters, local report, retry', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await gotoPath(page, '/batch')
  await expect(page.getByText('How it works')).toBeVisible()

  // Each row: total, count, status word (never colour alone).
  await expect(page.getByRole('button', { name: '60 USDT, 3 transfers, Completed' })).toBeVisible()
  const partly = page.getByRole('button', { name: '15 USDT, 3 transfers, Partly sent' })
  await expect(partly).toBeVisible()

  await partly.click()
  await expect(page).toHaveURL(/\/batch\/mock-batch-2/)
  const hero = page.getByTestId('batch-detail-hero')
  await expect(hero).toContainText('Partly sent')
  await expect(hero).toContainText('2 sent · 0 waiting · 1 failed')

  const filters = page.getByRole('group', { name: 'Filter' })
  await filters.getByRole('button', { name: /^Waiting/ }).click()
  await expect(page.getByText('No transfers here.')).toBeVisible()
  await filters.getByRole('button', { name: /^Failed/ }).click()
  await expect(page.getByText('No transfers here.')).toHaveCount(0)

  // The report is built in the client (Blob download), so it works without a backend.
  const download = page.waitForEvent('download')
  await page.getByTestId('batch-export').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('gasless-batch-mock-batch-2.csv')
  const csv = readFileSync((await file.path())!, 'utf8')
  expect(csv).toContain('address,amount,status')
  expect(csv).toContain('FAILED')
  expect(csv).toContain('SUCCESS')

  // Failed transfers offer the retry, which opens the retry review.
  await expect(mainButton(page)).toHaveText('Retry failed transfers')
  await expect(mainButton(page)).toHaveAttribute('data-active', 'true')
})

test('a refused batch send says what happened, and Try again sends it once', async ({ page }) => {
  // `?fail=` answers the FIRST batch POST once: the retry then goes through.
  await openScenario(page, 'funded', 'dark', { fail: 'RATE_LIMITED' })
  await enterPin(page)
  await awaitBalances(page, { USDT: 1250.75, TRX: 42.5 })
  await gotoPath(page, '/prepare-batch')
  const { contacts: [a, b] } = await mockAddresses(page)
  await pasteRows(page, [`${a}\t10\tAnna`, `${b}\t7\tBob`].join('\n'))
  await clickMain(page, 'Review 2 transfers', () => expect(page).toHaveURL(/create-batch/, { timeout: 1000 }))
  await clickMain(page, /Send 17 USDT/, () => expect(page.getByTestId('batch-sign-sheet')).toBeVisible({ timeout: 1000 }))
  await page.locator('[data-testid=sheet-actions] [data-bottom-action=main]').click()

  await expect(page.getByText('Transaction Sending Failed')).toBeVisible({ timeout: 30_000 })
  // The step card names the failed step and keeps the server's code for support.
  await expect(page.getByText(/RATE_LIMITED/)).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()

  // The mock refuses only once: the retry is sent and the batch is done.
  await expect(page.getByTestId('batch-sent')).toBeVisible({ timeout: 30_000 })
})
