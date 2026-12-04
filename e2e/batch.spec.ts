/**
 * Payroll input (BATCH-RESEARCH): upload a CSV with one bad line, fix it in place,
 * review, sign and send (mock), then open a partly sent batch, retry the failed
 * row and export the report.
 */
import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'
import { clickMain, enterPin, openScenario } from './helpers'

const BOM = '\uFEFF'
const CSV = [
  'address;amount;name;note',
  'TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit;150,00;Anna (design);Nov invoice',
  'THQbYWkPDChusW8gNSmrsHeM3Nd8NgrawJ;75.5;Bob;bonus',
  // Line 4: the last character is wrong (bad checksum).
  'TNCn58hYvZN1hMw5vurCz3LvV6oA2JvPQa;20;Carol;',
].join('\r\n')

async function go(page: import('@playwright/test').Page, path: string) {
  await page.evaluate((p) => {
    window.history.pushState({}, '', p)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test('payroll: CSV upload with a bad line, fix, review, send, retry failed, export', async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.getByText('1,250.75 USDT').first()).toBeVisible()

  await go(page, '/prepare-batch')
  await page.getByTestId('batch-file').setInputFiles({ name: 'team.csv', mimeType: 'text/csv', buffer: Buffer.from(`${BOM}${CSV}`) })
  await expect(page.getByTestId('batch-row')).toHaveCount(3)
  const bad = page.locator('[data-testid=batch-row][data-invalid]')
  await expect(bad).toHaveCount(1)
  await expect(bad).toContainText('Line 4: Invalid TRON address')
  await expect(page.getByTestId('batch-summary')).toContainText('2 recipients')

  // Fix the address in place.
  await bad.click()
  await page.getByTestId('batch-edit-address').fill('TNCn58hYvZN1hMw5vurCz3LvV6oA2JvPQZ')
  await page.locator('[data-bottom-action=main]:visible').last().click()
  await expect(page.locator('[data-testid=batch-row][data-invalid]')).toHaveCount(0)
  await expect(page.getByTestId('batch-summary')).toContainText('3 recipients')

  await clickMain(page, 'Review 3 transfers', () => expect(page).toHaveURL(/create-batch/, { timeout: 1000 }))
  await clickMain(page, /Send 245\.5/, () => expect(page.getByTestId('batch-sign-sheet')).toBeVisible({ timeout: 1000 }))
  await page.locator('[data-testid=sheet-actions] [data-bottom-action=main]').click()
  await expect(page.getByTestId('batch-sent')).toBeVisible({ timeout: 20_000 })
  // "Save as payroll list" is the standard pill (it once stretched into a big circle).
  const save = await page.getByTestId('batch-done-save').locator('button').boundingBox()
  expect(save!.height).toBeLessThan(64)
  expect(save!.width).toBeGreaterThan(save!.height * 3)
  await page.screenshot({ path: 'test-results/batch-sent.png' })

  // A partly sent batch: retry only the failed row, then export the report.
  await go(page, '/batch/mock-batch-2')
  await expect(page.getByTestId('batch-detail-hero')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByTestId('batch-export').click()
  expect((await download).suggestedFilename()).toBe('gasless-batch-mock-batch-2.csv')

  await clickMain(page, 'Retry failed transfers', () => expect(page).toHaveURL(/update-batch\/mock-batch-2/, { timeout: 1000 }))
  await expect(page.getByText('to 1 addresses').or(page.getByText('to 1 address'))).toBeVisible({ timeout: 15_000 })
})
