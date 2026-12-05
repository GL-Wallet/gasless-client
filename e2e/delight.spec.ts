/**
 * Delight pack: smart paste, amount chips, "You saved", long-press row menu,
 * pull to refresh and "money arrived". Mock mode, dark, DPR 2. With
 * DELIGHT_PROOF_DIR set, each test also saves a proof frame there.
 */
import type { Page } from '@playwright/test'
import path from 'node:path'
import process from 'node:process'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

test.use({ deviceScaleFactor: 2, colorScheme: 'dark' })

const PROOF = process.env.DELIGHT_PROOF_DIR
async function proof(page: Page, name: string) {
  if (PROOF)
    await page.screenshot({ path: path.join(PROOF, `${name}.png`) })
}

/** In-app navigation (keeps the unlocked session). */
async function go(page: Page, to: string) {
  await page.evaluate((p) => {
    window.history.pushState({}, '', p)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, to)
}

async function home(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.getByText('Recent activity')).toBeVisible()
}

test('smart paste: a valid address on the clipboard becomes a Paste chip', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard-read permission is Chromium-only in Playwright')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await home(page)
  const to = await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[2])
  await page.evaluate(t => navigator.clipboard.writeText(t), to)
  await go(page, '/wallet-transfer/USDT?to=&amount=')
  // The phone model (openScenario uses iOS): the on-screen pad takes the digits.
  await page.getByRole('group', { name: 'Amount keypad' }).getByRole('button', { name: '5', exact: true }).click()
  await page.locator('[data-send-cta]').click()
  const chip = page.getByTestId('paste-chip')
  await expect(chip).toContainText(`${to.slice(0, 4)}…${to.slice(-4)}`)
  await page.waitForTimeout(300)
  await proof(page, '1-paste-chip')
  await chip.click()
  await expect(page.getByTestId('send-to-input')).toHaveValue(to)
  await expect(chip).toHaveCount(0)
})

test('smart paste: an invalid clipboard shows nothing', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard-read permission is Chromium-only in Playwright')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await home(page)
  await page.evaluate(() => navigator.clipboard.writeText('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6u'))
  await go(page, '/wallet-transfer/USDT')
  await page.getByRole('group', { name: 'Amount keypad' }).getByRole('button', { name: '5', exact: true }).click()
  await page.locator('[data-send-cta]').click()
  await expect(page.getByTestId('send-to-input')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('paste-chip')).toHaveCount(0)
})

test('amount chips: presets over the balance are hidden; a tap sets the amount', async ({ page }) => {
  await home(page)
  await go(page, '/wallet-transfer/USDT')
  const chips = page.getByTestId('amount-chips')
  await expect(chips.locator('[data-amount-chip]')).toHaveCount(4)
  await chips.locator('[data-amount-chip="50"]').click()
  await expect(page.locator('output[aria-live]')).toHaveAttribute('aria-label', /50 USDT/)
  await page.waitForTimeout(500)
  await proof(page, '2-amount-chips')
  // Exchange has them too.
  await go(page, '/wallet-exchange')
  await expect(page.getByTestId('amount-chips')).toBeVisible()
})

test('you saved: shown under a confirmed USDT send with a known fee', async ({ page }) => {
  await home(page)
  const txid = 'ef'.repeat(32)
  await page.evaluate((to) => {
    sessionStorage.setItem('send:last-summary', JSON.stringify({ amountText: '25', token: 'USDT', address: to, fee: 3.2, at: Date.now() }))
  }, await page.evaluate(() => window.__GASLESS_MOCK__!.addresses.contacts[0]))
  await go(page, `/transaction-result/${txid}?status=submitted&kind=transfer&token=USDT`)
  const saved = page.getByTestId('you-saved')
  await expect(saved).toBeVisible({ timeout: 15_000 })
  await expect(saved).toContainText('Fee 3.2 TRX · usual fee ≈ 6.8 TRX')
  await expect(saved).toHaveAttribute('data-saved', '0.99')
  await page.waitForTimeout(1600)
  await proof(page, '3-you-saved')
})

test('long-press a history row opens the actions; a tap still opens the details', async ({ page }) => {
  await home(page)
  const row = page.locator('.hl-row-56').first()
  await row.click()
  await expect(page.getByText('Transaction details')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Transaction details')).toHaveCount(0)
  const box = (await row.boundingBox())!
  await page.mouse.move(box.x + 40, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(600)
  await page.mouse.up()
  const sheet = page.getByTestId('tx-actions')
  await expect(sheet).toBeVisible()
  await expect(sheet.locator('[data-tx-action]')).toHaveCount(4) // outgoing: Send again included
  await expect(page.getByText('Transaction details')).toHaveCount(0)
  await page.waitForTimeout(400)
  await proof(page, '4-long-press')
})

test('long-press is cancelled by a move (scrolling)', async ({ page }) => {
  await home(page)
  const box = (await page.locator('.hl-row-56').first().boundingBox())!
  await page.mouse.move(box.x + 40, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, box.y + 40, { steps: 4 })
  await page.waitForTimeout(600)
  await page.mouse.up()
  await expect(page.getByTestId('tx-actions')).toHaveCount(0)
})

test('pull to refresh with the mouse shows the sticker and refreshes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'synthetic mouse drags do not reach the pull library in Firefox headless')
  await home(page)
  await page.mouse.move(195, 200)
  await page.mouse.down()
  await page.mouse.move(195, 330, { steps: 12 })
  await expect(page.getByTestId('ptr-pulling')).toBeVisible()
  await page.waitForTimeout(250)
  await proof(page, '5-pull-mid')
  await page.mouse.up()
  // Refreshing is not "money arrived": no new transfer, no coins.
  await expect(page.getByTestId('coin-rain')).toHaveCount(0)
  // Past the threshold: the balance refreshes and the pull resets.
  await expect(page.getByTestId('ptr-pulling').first()).toBeHidden()
})

test('money arrived: a new incoming transfer plays the coin rain once', async ({ page }) => {
  await home(page)
  await page.waitForTimeout(800)
  const txid = await page.evaluate(() => window.__GASLESS_MOCK__!.simulateDeposit(50))
  await expect(page.getByTestId('coin-rain')).toBeVisible({ timeout: 8000 })
  await page.waitForTimeout(200)
  await proof(page, '6-coin-rain')
  await expect(page.locator('[data-arrived]')).toBeVisible()
  await expect(page.getByTestId('coin-rain')).toHaveCount(0, { timeout: 3000 })
  const seen = await page.evaluate(() => sessionStorage.getItem('home:arrived-seen'))
  expect(seen).toContain(txid)
})
