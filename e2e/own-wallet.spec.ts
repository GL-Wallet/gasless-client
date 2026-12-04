/**
 * Spec 007 smoke: plain web, a mocked TronLink (window.tronLink / tronWeb)
 * that signs with a throwaway key in Node, connect -> send USDT -> the relay
 * POST /transfer is intercepted and its payload checked. No network.
 */
import type { Page, Route } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { TronWeb, Trx, utils } from 'tronweb'

const shot = (name: string) => `${process.env.E2E_SHOTS ?? 'test-results/shots'}/${name}.png`

const me = utils.accounts.generateAccount()
const ADDRESS = me.address.base58
const RECIPIENT = utils.accounts.generateAccount().address.base58
const DEPOSIT = utils.accounts.generateAccount().address.base58
const FEE_TRX = 4.2
const USDT_BALANCE = 250
const TRX_BALANCE = 30

function block() {
  return {
    blockID: `0000000003${'4a1b2c8a5f0e1d2c3b4a59687766554433221100ffeeddccbbaa99'.slice(0, 54)}`,
    block_header: { raw_data: { number: 55_200_556, timestamp: Date.now() } },
  }
}

async function answerNode(route: Route, unknown: string[]) {
  const url = new URL(route.request().url())
  const path = url.pathname.replace(/^\//, '')
  const json = (body: unknown) => route.fulfill({ json: body })
  if (path === 'wallet/getblock' || path === 'wallet/getnowblock')
    return json(block())
  if (path === 'wallet/triggerconstantcontract' || path === 'wallet/triggersmartcontract') {
    const amount = BigInt(USDT_BALANCE * 1e6).toString(16).padStart(64, '0')
    return json({ result: { result: true }, constant_result: [amount], energy_used: 0 })
  }
  if (path === 'wallet/getaccount')
    return json({ address: TronWeb.address.toHex(ADDRESS), balance: TRX_BALANCE * 1e6 })
  if (path === 'wallet/getaccountresource' || path === 'wallet/getaccountnet')
    return json({ freeNetLimit: 600, freeNetUsed: 0 })
  if (path.startsWith('v1/accounts/'))
    return json({ success: true, data: [{ address: TronWeb.address.toHex(ADDRESS), balance: TRX_BALANCE * 1e6, trc20: [] }] })
  if (path === 'wallet/broadcasttransaction') {
    unknown.push(`BROADCAST ${path}`)
    return json({ result: false, code: 'TEST_NO_BROADCAST' })
  }
  unknown.push(`node ${path}`)
  return json({})
}

async function answerApi(route: Route, unknown: string[], transfers: unknown[]) {
  const request = route.request()
  const path = new URL(request.url()).pathname.replace(/^\/(?:undefined\/)?api\//, '')
  const json = (body: unknown, status = 200) => route.fulfill({ status, json: body })
  if (request.method() === 'POST' && /^transfer(?:\/.*)?$/.test(path)) {
    transfers.push({ path, body: request.postDataJSON() })
    return json({ txid: 'e2e-relay-txid' })
  }
  if (path.startsWith('transfer/info/'))
    return json({ address: DEPOSIT, fee: FEE_TRX, optimization: true })
  if (path === 'fees/range')
    return json({ minFee: FEE_TRX, maxFee: FEE_TRX * 2 })
  if (path.startsWith('energy/requirements/'))
    return json(65_000)
  if (path.startsWith('energy/count/'))
    return json(1)
  if (path === 'config/address')
    return json(DEPOSIT)
  unknown.push(`api ${request.method()} ${path}`)
  return json({}, 404)
}

/** Injects a TronLink-like provider. Signing happens in Node with the throwaway key. */
type SignBehaviour = (tx: any, n: number) => Promise<unknown> | unknown

async function installFakeTronLink(page: Page, signed: unknown[], behaviour?: SignBehaviour) {
  let n = 0
  await page.exposeFunction('__e2eSignTx', async (tx: any) => {
    n += 1
    if (behaviour) {
      const answer = await behaviour(tx, n)
      if (answer !== undefined)
        return answer
    }
    const result = utils.crypto.signTransaction(me.privateKey, tx)
    signed.push(result)
    return result
  })
  await page.exposeFunction('__e2eSignMessage', (message: string) => Trx.signMessageV2(message, me.privateKey))
  await page.addInitScript(({ base58, hex }) => {
    const tronWeb = {
      ready: true,
      defaultAddress: { base58, hex },
      fullNode: { host: 'https://api.shasta.trongrid.io' },
      solidityNode: { host: 'https://api.shasta.trongrid.io' },
      eventServer: { host: 'https://api.shasta.trongrid.io' },
      trx: {
        // Like TronLink: sign() takes the tx and returns it with a signature.
        sign: (tx: unknown) => (window as any).__e2eSignTx(tx),
        signMessageV2: (message: string) => (window as any).__e2eSignMessage(message),
        getBlockByNumber: async () => ({ blockID: '0000000000000000d698d4192c56cb6be724a558448e2684802de4d6cd8690dc' }),
      },
    }
    const w = window as any
    w.tronWeb = tronWeb
    w.tronLink = {
      ready: true,
      tronWeb,
      request: async ({ method }: { method: string }) => (method === 'tron_requestAccounts' ? { code: 200, message: 'ok' } : null),
    }
  }, { base58: ADDRESS, hex: me.address.hex })
}

async function setup(page: Page, behaviour?: SignBehaviour) {
  const ctx = { unknown: [] as string[], transfers: [] as { path: string, body: any }[], signed: [] as unknown[], errors: [] as string[] }
  page.on('pageerror', e => ctx.errors.push(e.message))
  await page.route(/https:\/\/api\.(shasta\.)?trongrid\.io\//, route => answerNode(route, ctx.unknown))
  // Only the backend: Vite also serves modules under /src/kernel/api/.
  await page.route(/^https:\/\/localhost:\d+\/(?:undefined\/)?api\//, route => answerApi(route, ctx.unknown, ctx.transfers))
  // Anything else off-origin (analytics, fonts, Sentry): drop.
  await page.route(url => !/^https?:\/\/localhost:\d+\//.test(url.toString()) && !/trongrid\.io/.test(url.toString()), route => route.abort())
  await installFakeTronLink(page, ctx.signed, behaviour)
  return ctx
}

async function connectAndFillSend(page: Page, amount: string, screenshots = false) {
  await page.goto('/?web=1')
  await page.getByTestId('onboarding-connect').click()
  await expect(page.getByTestId('connect-wallet')).toBeVisible()
  if (screenshots)
    await page.screenshot({ path: shot('01-connect') })
  await page.getByTestId('connect-tronlink').click()
  await expect(page.getByTestId('wallet-kind-badge')).toBeVisible({ timeout: 20_000 })
  await page.goto('/wallet-transfer/USDT')
  const info = page.waitForResponse(r => r.url().includes('/api/transfer/info/'))
  await page.getByPlaceholder(/address/i).fill(RECIPIENT)
  await page.getByPlaceholder(/amount/i).fill(amount)
  await info
}

test('wallet refuses the fee: nothing is sent, the user sees why', async ({ page }) => {
  let releaseFirst!: () => void
  const firstHeld = new Promise<void>(resolve => (releaseFirst = resolve))
  const ctx = await setup(page, async (_tx, n) => {
    if (n === 1)
      await firstHeld // keep request 1 pending so the prompt can be checked
    if (n === 2)
      throw new Error('Confirmation declined by user')
    return undefined
  })
  await connectAndFillSend(page, '5')
  await expect(page.getByRole('button', { name: /^send$/i })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: /^send$/i }).click()
  await page.getByRole('button', { name: /^sign in tronlink$/i }).click()

  await expect(page.getByText(/request 1 of 2/i)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/confirm in tronlink/i)).toBeVisible()
  // Both requests are listed with progress (spec 015).
  await expect(page.getByTestId('signing-sheet')).toHaveAttribute('data-phase', 'progress')
  await page.screenshot({ path: shot('06-signing-prompt') })
  releaseFirst()

  // Shown in the sheet, in the ErrorState style; nothing was sent.
  await expect(page.getByText(/WALLET_REJECTED/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/you declined in tronlink/i)).toBeVisible()
  await expect(page.getByText(/nothing was sent/i).first()).toBeVisible()
  await page.screenshot({ path: shot('07-refused') })
  expect(ctx.transfers).toEqual([])
  expect(ctx.errors).toEqual([])
})

test('connect TronLink on the plain web and send USDT through the relay', async ({ page }) => {
  const { unknown, transfers, signed, errors } = await setup(page)

  await page.goto('/?web=1')
  await page.getByTestId('onboarding-connect').click()
  await expect(page.getByTestId('connect-wallet')).toBeVisible()
  await page.screenshot({ path: shot('01-connect') })

  await page.getByTestId('connect-tronlink').click()
  // Home with the connected wallet.
  await expect(page.getByTestId('wallet-kind-badge')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(`${USDT_BALANCE}`).first()).toBeVisible({ timeout: 20_000 })
  // No passcode, backup or biometrics for a connected wallet on the web.
  await expect(page.getByText(/biometric/i)).toHaveCount(0)
  await page.screenshot({ path: shot('02-home-connected') })

  await page.goto('/wallet-transfer/USDT')
  const info = page.waitForResponse(r => r.url().includes('/api/transfer/info/'))
  await page.getByPlaceholder(/address/i).fill(RECIPIENT)
  await page.getByPlaceholder(/amount/i).fill('12.34')
  await info
  // The relay fee (plus the bandwidth allowance) is shown before sending.
  await expect(page.getByText(/\+.*4\.\d.*TRX/).first()).toBeVisible({ timeout: 20_000 })
  const send = page.getByRole('button', { name: /^send$/i })
  await expect(send).toBeEnabled()
  await page.screenshot({ path: shot('03-send-form') })
  await send.click()

  const notice = page.getByTestId('external-sign-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toContainText(/sign 2 transactions/i)
  await page.waitForTimeout(600) // drawer animation
  await page.getByRole('dialog').screenshot({ path: shot('04-confirm-two-signatures') })
  await page.getByRole('button', { name: /^sign in tronlink$/i }).click()

  await expect.poll(() => transfers.length, { timeout: 30_000 }).toBe(1)
  await page.screenshot({ path: shot('05-after-send') })

  // ---- the relay payload ----
  const { path, body } = transfers[0]
  expect(path).toBe('transfer') // no Telegram user on the plain web
  const usdt = body.signedUsdtTransaction
  const fee = body.signedTrxTransaction
  expect(signed).toHaveLength(2)
  for (const tx of [usdt, fee]) {
    expect(utils.transaction.txCheck(tx)).toBe(true)
    expect(Trx.ecRecover(tx)).toBe(ADDRESS)
    expect(tx.signature).toHaveLength(1)
    const ttl = tx.raw_data.expiration - Date.now()
    expect(ttl).toBeGreaterThan(13 * 60_000)
    expect(ttl).toBeLessThanOrEqual(15 * 60_000 + 5_000)
  }
  const call = usdt.raw_data.contract[0].parameter.value
  expect(TronWeb.address.fromHex(call.owner_address)).toBe(ADDRESS)
  expect(TronWeb.address.fromHex(call.contract_address)).toBe('TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs')
  expect(call.data.slice(0, 8)).toBe('a9059cbb')
  expect(TronWeb.address.fromHex(`41${call.data.slice(32, 72)}`)).toBe(RECIPIENT)
  expect(BigInt(`0x${call.data.slice(72, 136)}`)).toBe(12_340_000n)
  expect(usdt.raw_data.fee_limit).toBe(40_000_000)

  const transfer = fee.raw_data.contract[0].parameter.value
  expect(fee.raw_data.contract[0].type).toBe('TransferContract')
  expect(TronWeb.address.fromHex(transfer.owner_address)).toBe(ADDRESS)
  expect(TronWeb.address.fromHex(transfer.to_address)).toBe(DEPOSIT)
  expect(transfer.amount).toBe(FEE_TRX * 1e6)

  expect(unknown.filter(u => u.startsWith('BROADCAST'))).toEqual([])
  expect(errors).toEqual([])
  // Calls the mocks did not expect (informational; the app must still work).
  console.warn('unanswered calls:', [...new Set(unknown)])
})
