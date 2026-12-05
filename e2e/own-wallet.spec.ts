/**
 * Spec 007 / 015 smoke: plain web (`?web=1`), a mocked TronLink (window.tronLink /
 * tronWeb) that signs with a throwaway key in Node, then the amount-first Send
 * (keypad → recipient → SigningSheet). The relay POST /transfer is intercepted and
 * its payload checked. No network: every backend and TronGrid call is answered here.
 */
import type { Page, Route } from '@playwright/test'
import process from 'node:process'
import { expect, test } from '@playwright/test'
import { TronWeb, Trx, utils } from 'tronweb'

const shot = (name: string) => `${process.env.E2E_SHOTS ?? 'test-results/shots'}/own-wallet-${name}.png`

const me = utils.accounts.generateAccount()
const other = utils.accounts.generateAccount()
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

interface Ctx {
  unknown: string[]
  transfers: { path: string, body: any }[]
  signed: unknown[]
  errors: string[]
}

/** How the relay answers POST /transfer instead of the 201. Undefined keeps the 201. */
type RelayAnswer = (body: any) => { status: number, body: unknown } | undefined

async function answerNode(route: Route, ctx: Ctx) {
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
  if (/^v1\/accounts\/[^/]+\/transactions/.test(path))
    return json({ success: true, data: [], meta: {} })
  if (path.startsWith('v1/accounts/'))
    return json({ success: true, data: [{ address: TronWeb.address.toHex(ADDRESS), balance: TRX_BALANCE * 1e6, trc20: [] }] })
  if (path === 'wallet/broadcasttransaction') {
    ctx.unknown.push(`BROADCAST ${path}`)
    return json({ result: false, code: 'TEST_NO_BROADCAST' })
  }
  if (path === 'wallet/gettransactioninfobyid' || path === 'wallet/gettransactionbyid')
    return json({})
  ctx.unknown.push(`node ${path}`)
  return json({})
}

async function answerApi(route: Route, ctx: Ctx, relay?: RelayAnswer) {
  const request = route.request()
  const path = new URL(request.url()).pathname.replace(/^\/(?:undefined\/)?api\//, '')
  const json = (body: unknown, status = 200) => route.fulfill({ status, json: body })
  if (request.method() === 'POST' && /^transfer(?:\/.*)?$/.test(path)) {
    const body = request.postDataJSON()
    ctx.transfers.push({ path, body })
    const override = relay?.(body)
    if (override)
      return json(override.body, override.status)
    const txid = body?.signedUsdtTransaction?.txID ?? 'e2e-relay-txid'
    return json({ message: 'Transfer submitted', transactionId: txid, usdtTxHash: txid, feeTxHash: body?.signedTrxTransaction?.txID, txid, operationId: 'e2e-op' }, 201)
  }
  if (path.startsWith('transfer/info/')) {
    return json({
      address: DEPOSIT,
      fee: FEE_TRX,
      optimization: true,
      quoteId: 'e2e-quote',
      quoteExpiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      feeSource: 'live',
    })
  }
  if (path.startsWith('transfer/status/'))
    return json({ txid: path.split('/').pop(), kind: 'TRANSFER', state: 'PENDING', final: false, chainReadable: true, checkedAt: new Date().toISOString() })
  if (path === 'fees/range')
    return json({ asset: 'TRX', network: 'TRON', unit: 'TRX', minFee: FEE_TRX, maxFee: FEE_TRX * 2, networkMinFee: 6.5, networkMaxFee: 13.4 })
  if (path.startsWith('energy/requirements/'))
    return json(65_000)
  if (path.startsWith('energy/count/'))
    return json(1)
  if (path === 'config/address')
    return json(DEPOSIT)
  if (path === 'exchange/info')
    return json({ rate: 3.6, minAmount: 5, fee: 1, balance: 25_000, optimization: true })
  ctx.unknown.push(`api ${request.method()} ${path}`)
  return json({ statusCode: 404, code: 'NOT_FOUND', message: 'not mocked' }, 404)
}

/** Decides one signature: return a value to answer with it, throw to refuse, undefined to sign. */
type SignBehaviour = (tx: any, n: number) => Promise<unknown> | unknown

/** Injects a TronLink-like provider. Signing happens in Node with the throwaway key. */
async function installFakeTronLink(page: Page, ctx: Ctx, behaviour?: SignBehaviour) {
  let n = 0
  await page.exposeFunction('__e2eSignTx', async (tx: any) => {
    n += 1
    if (behaviour) {
      const answer = await behaviour(tx, n)
      if (answer !== undefined)
        return answer
    }
    const result = utils.crypto.signTransaction(me.privateKey, tx)
    ctx.signed.push(result)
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

async function setup(page: Page, behaviour?: SignBehaviour, relay?: RelayAnswer): Promise<Ctx> {
  const ctx: Ctx = { unknown: [], transfers: [], signed: [], errors: [] }
  page.on('pageerror', e => ctx.errors.push(e.message))
  await page.route(/https:\/\/api\.(shasta\.)?trongrid\.io\//, route => answerNode(route, ctx))
  // Only the backend: Vite also serves modules under /src/kernel/api/.
  await page.route(/^https:\/\/localhost:\d+\/(?:undefined\/)?api\//, route => answerApi(route, ctx, relay))
  // Anything else off-origin (analytics, fonts, Sentry): drop.
  await page.route(url => !/^https?:\/\/localhost:\d+\//.test(url.toString()) && !/trongrid\.io/.test(url.toString()), route => route.abort())
  await installFakeTronLink(page, ctx, behaviour)
  return ctx
}

/** Plain web: the welcome screen's connect action → Connect wallet → TronLink → Home. */
async function connect(page: Page) {
  await page.goto('/?web=1')
  await page.getByRole('button', { name: /connect your wallet|connect wallet/i }).first().click()
  await expect(page.getByTestId('connect-wallet')).toBeVisible()
  await page.getByTestId('connect-tronlink').click()
  // Home with the connected wallet.
  await expect(page.getByTestId('wallet-kind-badge')).toBeVisible({ timeout: 20_000 })
}

/** Amount-first Send: keypad → Choose recipient → address → Continue → the SigningSheet review. */
async function openSigningReview(page: Page, amount: string) {
  await page.goto('/wallet-transfer/USDT')
  const keypad = page.getByRole('group', { name: /keypad|number pad/i })
  await expect(keypad).toBeVisible({ timeout: 20_000 })
  for (const key of amount) {
    const name = key === '.' ? /^[.,]$/ : new RegExp(`^${key}$`)
    await keypad.getByRole('button', { name }).click()
  }
  await expect(page.getByRole('button', { name: 'Choose recipient' })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Choose recipient' }).click()
  await expect(page).toHaveURL(/step=to/)

  const info = page.waitForResponse(r => r.url().includes('/api/transfer/info/'))
  await page.getByRole('textbox', { name: 'To' }).fill(RECIPIENT)
  await info
  const sheet = page.getByTestId('signing-sheet')
  // No Telegram on the plain web: the in-page Continue replaces the MainButton.
  await expect(async () => {
    if (!await sheet.isVisible())
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 1000 })
    await expect(sheet).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 20_000 })
  await expect(sheet).toHaveAttribute('data-phase', 'review')
  return sheet
}

function signButton(page: Page) {
  return page.getByTestId('signing-sheet').getByRole('button', { name: /^sign in tronlink$/i })
}

test('connect TronLink on the plain web and send USDT through the relay (2 signatures)', async ({ page }) => {
  const ctx = await setup(page)
  await connect(page)
  await expect(page.getByText(`${USDT_BALANCE}`).first()).toBeVisible({ timeout: 20_000 })
  // No passcode, backup or biometrics for a connected wallet on the web.
  await expect(page.getByText(/biometric/i)).toHaveCount(0)

  const sheet = await openSigningReview(page, '12.34')
  const notice = sheet.getByTestId('external-sign-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toContainText(/2/)
  await page.screenshot({ path: shot('review') })
  await signButton(page).click()

  await expect.poll(() => ctx.transfers.length, { timeout: 30_000 }).toBe(1)
  await expect(page).toHaveURL(/transaction-result\//, { timeout: 20_000 })

  // ---- the relay payload ----
  const { path, body } = ctx.transfers[0]
  expect(path).toBe('transfer') // no Telegram user on the plain web
  const usdt = body.signedUsdtTransaction
  const fee = body.signedTrxTransaction
  expect(ctx.signed).toHaveLength(2)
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

  expect(ctx.unknown.filter(u => u.startsWith('BROADCAST'))).toEqual([])
  expect(ctx.errors).toEqual([])
})

test('cancel at request 1: nothing is sent, back to the review', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>(resolve => (release = resolve))
  const ctx = await setup(page, async (_tx, n) => {
    if (n === 1)
      await held // keep request 1 open in the wallet until the user cancels
    return undefined
  })
  await connect(page)
  const sheet = await openSigningReview(page, '5')
  await signButton(page).click()

  await expect(sheet).toHaveAttribute('data-phase', 'progress', { timeout: 20_000 })
  await expect(sheet.getByText(/1 of 2/i).first()).toBeVisible()
  await sheet.getByTestId('signing-cancel').click()
  // The wallet answers after Cancel: that signature is dropped.
  release()

  await expect(page.getByText(/cancelled\. nothing was sent/i).first()).toBeVisible({ timeout: 20_000 })
  await expect(sheet).toHaveAttribute('data-phase', 'review')
  expect(ctx.transfers).toEqual([])
  expect(ctx.unknown.filter(u => u.startsWith('BROADCAST'))).toEqual([])
  expect(ctx.errors).toEqual([])
})

test('the wallet refuses the fee: error in the sheet, nothing sent, Try again returns to the review', async ({ page }) => {
  const ctx = await setup(page, async (_tx, n) => {
    if (n === 2)
      throw new Error('Confirmation declined by user')
    return undefined
  })
  await connect(page)
  const sheet = await openSigningReview(page, '5')
  await signButton(page).click()

  await expect(sheet).toHaveAttribute('data-phase', 'error', { timeout: 20_000 })
  await expect(sheet.getByText(/WALLET_REJECTED/)).toBeVisible()
  await expect(sheet.getByText(/you declined in tronlink/i)).toBeVisible()
  await expect(sheet.getByText(/nothing was sent/i).first()).toBeVisible()
  await page.screenshot({ path: shot('refused') })
  expect(ctx.transfers).toEqual([])

  await sheet.getByRole('button', { name: 'Try again' }).click()
  await expect(sheet).toHaveAttribute('data-phase', 'review')
  await expect(signButton(page)).toBeEnabled()
  expect(ctx.transfers).toEqual([])
  expect(ctx.errors).toEqual([])
})

test('409 ALREADY_BROADCAST: the wallet had already sent it, so it is followed and never signed again', async ({ page }) => {
  // The relay answers the way it does when the wallet itself broadcast the very
  // same transfer: 409 with our txid, no fee taken.
  const ctx = await setup(page, undefined, body => ({
    status: 409,
    body: {
      statusCode: 409,
      code: 'ALREADY_BROADCAST',
      message: 'This transaction was already broadcast',
      operationId: 'e2e-op',
      outcome: 'NOT_SENT',
      retryable: false,
      details: { txid: body?.signedUsdtTransaction?.txID, chainResult: 'SUCCESS' },
    },
  }))
  await connect(page)
  const sheet = await openSigningReview(page, '5')
  await signButton(page).click()

  // One relay call, and the user is told no fee was taken (spec own-wallet).
  await expect.poll(() => ctx.transfers.length, { timeout: 30_000 }).toBe(1)
  await expect(page.getByText('Your wallet already sent this transfer. No fee was taken.')).toBeVisible({ timeout: 20_000 })
  // Followed to the result as a sent transfer, not as a failure or an unknown.
  await expect(page).toHaveURL(/status=submitted/, { timeout: 20_000 })
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Your transfer may already be sent')).toHaveCount(0)
  // Exactly the two signatures of this attempt: nothing was re-signed or re-sent.
  expect(ctx.signed).toHaveLength(2)
  expect(ctx.transfers).toHaveLength(1)
  expect(ctx.unknown.filter(u => u.startsWith('BROADCAST'))).toEqual([])
  expect(ctx.errors).toEqual([])
})

test('409 without a txid: reported as "may already be sent", never as failed or a retry', async ({ page }) => {
  // No envelope verdict and no txid: the app cannot prove anything was sent.
  const ctx = await setup(page, undefined, () => ({
    status: 409,
    body: { statusCode: 409, message: 'Conflict', operationId: 'e2e-op' },
  }))
  await connect(page)
  await openSigningReview(page, '5')
  await signButton(page).click()

  await expect(page.getByText('Your transfer may already be sent')).toBeVisible({ timeout: 20_000 })
  await expect(page).toHaveURL(/status=unknown/, { timeout: 20_000 })
  await expect(page.getByText('We couldn\'t confirm the result. Check your history before sending again, or you may pay twice.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check history' })).toBeVisible()
  // Nothing was proven unsent, so a one-tap retry must not be offered.
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await expect(page.getByText('Transfer not sent')).toHaveCount(0)
  expect(ctx.signed).toHaveLength(2)
  expect(ctx.transfers).toHaveLength(1)
})

test('session ended (TronLink switched to another account): Sign leads to Reconnect, nothing sent', async ({ page }) => {
  const ctx = await setup(page)
  await connect(page)
  // While the app was away the user switched TronLink to another account: from the
  // next load on, the wallet no longer offers the connected address.
  await page.addInitScript(({ base58, hex }) => {
    const w = window as any
    w.tronWeb.defaultAddress = { base58, hex }
  }, { base58: other.address.base58, hex: other.address.hex })
  const sheet = await openSigningReview(page, '5')
  await signButton(page).click()

  await expect(page).toHaveURL(/connect-wallet\?reconnect=tronlink/, { timeout: 20_000 })
  await expect(page.getByText(/reconnect your wallet to continue/i).first()).toBeVisible()
  await expect(page.getByTestId('connect-wallet')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  expect(ctx.signed).toEqual([])
  expect(ctx.transfers).toEqual([])
  expect(ctx.errors).toEqual([])
})
