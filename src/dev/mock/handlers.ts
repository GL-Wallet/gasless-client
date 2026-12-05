/**
 * MSW request handlers for mock mode (spec 017): the backend (/api on any origin)
 * and TronGrid (full node + v1). Anything else that leaves this origin is refused,
 * so mock mode never touches a real network.
 */
import type { Scenario } from './scenarios'
import { delay, http, HttpResponse } from 'msw'
import { utils as tronUtils, TronWeb } from 'tronweb'
import { readDevOptions } from '@/dev/telegram-env'
import { FULL_NODE } from '@/kernel/tron/config'
import { MOCK_ERRORS } from './errors'
import { addresses, ENERGY_TO_EMPTY, ENERGY_TO_HOLDER, errorEnvelope, FEE, MOCK_USER_ID, randomTxid, referrals, trxHistory, usdtHistory } from './fixtures'

/**
 * Typical latency, so skeletons and spinners are visible. `?latency=fixed`: constant
 * (ui:score). `?latency=slow`: the chain (balances, history) takes 20 s, to capture
 * the skeleton and "Updating" states; the backend stays fast so the app starts.
 */
const devOptions = readDevOptions()
const latencyOption = devOptions.latency
const latency = (chain = false) => delay(chain && latencyOption === 'slow' ? 20_000 : latencyOption ? 150 : 120 + Math.round(Math.random() * 180))
/** The mock referral reward was claimed in this page load (it then reads 0). */
let rewardClaimed = false

/** Runtime switches for e2e (window.__GASLESS_MOCK__.toggles). */
export const mockToggles = {
  /** History pages after the first (a `fingerprint` cursor) answer a network error. */
  failOlderPages: false,
}

export function createHandlers(scenario: Scenario) {
  const { wallet, deposit, bank, contacts } = addresses()
  let userCreated = scenario.userExists
  /** First time each txid was seen: status turns confirmed a few seconds later. */
  const seen = new Map<string, number>()
  const known = new Set([wallet, ...contacts, deposit, bank])
  const outcomeUnknown = () => HttpResponse.json(
    errorEnvelope(409, 'OUTCOME_UNKNOWN', 'The transfer may already be on its way. Check its status before trying again.', {
      outcome: 'UNKNOWN',
      retryable: false,
    }),
    { status: 409 },
  )

  // `?fail=<CODE>`: the first money POST of this page load answers that backend
  // error (src/dev/mock/errors.ts); later ones succeed, so "Try again" works.
  let failUsed = false
  const injectedFailure = (txid: string) => {
    const code = devOptions.fail
    if (!code || failUsed)
      return undefined
    failUsed = true
    if (code === 'PENDING_202') {
      return HttpResponse.json({
        status: 'PENDING',
        code: 'OUTCOME_UNKNOWN',
        message: 'The transfer is being confirmed.',
        txid,
        usdtTxHash: txid,
        feeTxHash: randomTxid(),
        statusUrl: `/api/transfer/status/${txid}`,
        operationId: crypto.randomUUID(),
      }, { status: 202 })
    }
    const mock = MOCK_ERRORS[code]
    if (!mock) {
      console.warn(`[mock] Unknown ?fail=${code}. Known: PENDING_202, ${Object.keys(MOCK_ERRORS).join(', ')}`)
      return undefined
    }
    return HttpResponse.json(
      errorEnvelope(mock.status, code, `Mock ${code}`, {
        outcome: mock.outcome,
        retryable: mock.retryable ?? false,
        ...(mock.details && { details: mock.details(txid) }),
      }),
      { status: mock.status, headers: mock.headers },
    )
  }

  const transfer = async ({ request }: { request: Request }) => {
    const body = await request.json() as { signedUsdtTransaction?: { txID?: string }, signedTrxTransaction?: { txID?: string } }
    const txid = body.signedUsdtTransaction?.txID ?? randomTxid()
    const failure = injectedFailure(txid)
    if (failure)
      return failure
    if (scenario.outcomeUnknown)
      return outcomeUnknown()
    return HttpResponse.json({
      message: 'Transfer submitted',
      transactionId: txid,
      usdtTxHash: txid,
      feeTxHash: body.signedTrxTransaction?.txID ?? randomTxid(),
      txid,
      operationId: crypto.randomUUID(),
    }, { status: 201 })
  }

  const api = [
    // Network-down scenario: every backend call fails like a lost connection.
    http.all('*/api/*', () => (scenario.apiDown ? HttpResponse.error() : undefined)),
    // `?fail=SESSION_EXPIRED`: initData older than 24 h, every call is refused.
    http.all('*/api/*', () => {
      if (devOptions.fail !== 'SESSION_EXPIRED')
        return undefined
      const counter = window as unknown as { __mockAuthRefusals?: number }
      counter.__mockAuthRefusals = (counter.__mockAuthRefusals ?? 0) + 1
      return HttpResponse.json(errorEnvelope(403, 'UNAUTHORIZED', 'Unauthorized', { outcome: 'NOT_SENT', retryable: false }), { status: 403 })
    }),
    http.all('*/api/*', async () => {
      await latency()
    }),

    http.get('*/api/user', () => HttpResponse.json(userCreated ? { id: MOCK_USER_ID } : null)),
    http.post('*/api/user', () => {
      userCreated = true
      return HttpResponse.json({ id: MOCK_USER_ID }, { status: 201 })
    }),
    http.patch('*/api/user', () => HttpResponse.json({ id: MOCK_USER_ID })),

    http.get('*/api/transfer/info/:address', () => HttpResponse.json({
      address: deposit,
      fee: FEE.min,
      optimization: true,
      quoteId: `q-${randomTxid().slice(0, 12)}`,
      quoteExpiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      feeSource: 'live',
    })),
    http.post('*/api/transfer', transfer),
    http.post('*/api/transfer/:userId', transfer),
    http.get('*/api/transfer/status/:txid', ({ params }) => {
      // Counted for e2e (MSW answers inside the page, so Playwright sees no request).
      const counter = window as unknown as { __mockRelayPolls?: number }
      counter.__mockRelayPolls = (counter.__mockRelayPolls ?? 0) + 1
      // `?relay=SUCCESS|FAILED|NOT_SENT|PENDING` settles (or keeps open) an unknown outcome.
      const state = devOptions.relay ?? (scenario.outcomeUnknown ? 'PENDING' : 'SUCCESS')
      return HttpResponse.json({
        txid: params.txid,
        kind: 'TRANSFER',
        state,
        final: state !== 'PENDING',
        chainReadable: true,
        chainResult: state === 'SUCCESS' ? 'SUCCESS' : state === 'FAILED' ? 'REVERT' : undefined,
        payout: { state: state === 'SUCCESS' ? 'PAID' : 'PENDING', txid: state === 'SUCCESS' ? randomTxid() : undefined },
        checkedAt: new Date().toISOString(),
      })
    }),

    http.get('*/api/exchange/info', () => HttpResponse.json({ rate: 3.62, minAmount: 5, fee: 1, balance: 25_000, optimization: true })),
    http.post('*/api/exchange', async ({ request }) => {
      const body = await request.json() as { txID?: string }
      const failure = injectedFailure(body?.txID ?? randomTxid())
      if (failure)
        return failure
      if (scenario.outcomeUnknown)
        return outcomeUnknown()
      return HttpResponse.json({ txid: randomTxid(), usdtTxid: body?.txID ?? randomTxid(), operationId: crypto.randomUUID() }, { status: 201 })
    }),

    // Prod values (/fees/range): 3.5 TRX to an active address, 7 to a new one.
    http.get('*/api/fees/range', () => HttpResponse.json({ asset: 'TRX', network: 'TRON', unit: 'TRX', minFee: 3.5, maxFee: 7, networkMinFee: 6.77, networkMaxFee: 13.37, networkFeeSource: 'chain' })),
    http.get('*/api/fees/deposit-address', () => HttpResponse.json({ asset: 'TRX', network: 'TRON', address: deposit })),
    http.get('*/api/config/address', () => HttpResponse.json(bank)),
    http.get('*/api/energy/requirements/:address', ({ params }) => HttpResponse.json(known.has(String(params.address)) ? ENERGY_TO_HOLDER : ENERGY_TO_EMPTY)),
    http.get('*/api/energy/count/:address', () => HttpResponse.json(0)),

    // Rewards: `referrals` scenarios have 130 friends and 8.3 TRX to claim (`?reward=3.2`: below the
    // 5 TRX minimum); a claim pays it out once.
    http.get('*/api/referral/rewards/:id', () => HttpResponse.json(scenario.referrals && !rewardClaimed ? (devOptions.reward ?? 8.3) : 0)),
    http.get('*/api/referral/limit', () => HttpResponse.json(5)),
    http.get('*/api/referral/referrals/count/:id', () => HttpResponse.json(scenario.referrals ? referrals().length : 0)),
    http.get('*/api/referral/referrals/:id', async ({ request }) => {
      await latency()
      if (!scenario.referrals)
        return HttpResponse.json([])
      // Paged like the API (?page=1&limit=10).
      const url = new URL(request.url)
      const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
      const limit = Math.max(1, Number(url.searchParams.get('limit')) || 10)
      const all = referrals().map(f => rewardClaimed ? { ...f, currentReward: 0 } : f)
      return HttpResponse.json(all.slice((page - 1) * limit, page * limit))
    }),
    http.post('*/api/referral/claim/:id', async () => {
      await latency()
      rewardClaimed = true
      return HttpResponse.json({ txid: randomTxid(), amount: 8.3 }, { status: 201 })
    }),

    http.post('*/api/bot/:action', () => HttpResponse.json({ ok: true })),
    http.post('*/api/notifications/write-access', async ({ request }) => {
      const body = await request.json() as { granted?: boolean, addresses?: string[], incoming?: boolean }
      return HttpResponse.json({
        writeAccess: !!body.granted,
        blocked: false,
        incoming: !!body.incoming,
        watchedAddresses: body.addresses?.length ?? 0,
        addresses: { accepted: body.addresses ?? [], rejected: [], truncated: false },
      })
    }),

    http.get('*/api/batch', () => HttpResponse.json([
      { id: 'mock-batch-1', status: 'SUCCESS', txs: contacts.map((address, i) => ({ id: `mock-btx-${i}`, address, amount: 10 * (i + 1), status: 'SUCCESS' })) },
      { id: 'mock-batch-2', status: 'PARTIALLY_COMPLETED', txs: contacts.map((address, i) => ({ id: `mock-btx2-${i}`, address, amount: 5, status: i === 2 ? 'FAILED' : 'SUCCESS' })) },
    ])),
    http.get('*/api/batch/retryable/:id', ({ params }) => HttpResponse.json({ id: params.id, status: 'FAILED', txs: [{ id: 'mock-btx2-2', address: contacts[2], amount: 5, status: 'FAILED' }] })),
    // The partly sent list entry keeps its state (retry and export e2e); other ids are in flight.
    http.get('*/api/batch/mock-batch-2', () => HttpResponse.json({ id: 'mock-batch-2', status: 'PARTIALLY_COMPLETED', txs: contacts.map((address, i) => ({ id: `mock-btx2-${i}`, address, amount: 5, status: i === 2 ? 'FAILED' : 'SUCCESS' })) })),
    http.get('*/api/batch/:id', ({ params }) => HttpResponse.json({ id: params.id, status: 'PENDING', txs: contacts.map((address, i) => ({ id: `mock-btx-${i}`, address, amount: 10, status: i ? 'PENDING' : 'SUCCESS' })) })),
    http.post('*/api/batch', () => injectedFailure(randomTxid()) ?? (scenario.outcomeUnknown ? outcomeUnknown() : HttpResponse.json({ success: true, batchId: 'mock-batch-3', operationId: crypto.randomUUID() }, { status: 201 }))),
    http.post('*/api/batch/:id', ({ params }) => HttpResponse.json({ success: true, batchId: params.id, status: 'PENDING', retried: 1, rechecked: 0, operationId: crypto.randomUUID(), message: 'Retry started' })),

    // Social (payment requests, receipts, @username directory, invites).
    http.post('*/api/social/requests', async ({ request }) => {
      const body = await request.json() as { amount?: number, address: string, note?: string }
      // No amount: an open request (the payer chooses); its own id so GET answers with amount null.
      const id = body.amount === undefined ? 'MockOpen01' : 'MockReq001'
      return HttpResponse.json({ id, amount: body.amount ?? null, address: body.address, note: body.note ?? null, link: `https://t.me/gasless_bot/app?startapp=pay_${id}`, preparedMessageId: null, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() }, { status: 201 })
    }),
    // The caller's own sent requests (Activity section), newest first. The cursor is the mock's
    // own offset: the app only ever passes back what it got, like the server's opaque one.
    http.get('*/api/social/requests', ({ request }) => {
      const url = new URL(request.url)
      const limit = Number(url.searchParams.get('limit') ?? 20)
      const from = Number(url.searchParams.get('cursor') ?? 0)
      const rows = [
        { id: 'MockReq001', amount: 25.5, note: 'Dinner on Friday', address: contacts[0], link: 'https://t.me/gasless_bot/app?startapp=pay_MockReq001', createdAt: new Date(Date.now() - 3600e3).toISOString(), expiresAt: new Date(Date.now() + 29 * 864e5).toISOString(), expired: false },
        // An open request: no amount and no note.
        { id: 'MockOpen01', amount: null, note: null, address: wallet, link: 'https://t.me/gasless_bot/app?startapp=pay_MockOpen01', createdAt: new Date(Date.now() - 2 * 864e5).toISOString(), expiresAt: new Date(Date.now() + 28 * 864e5).toISOString(), expired: false },
        { id: 'MockExpir1', amount: 12, note: 'Concert tickets', address: contacts[1], link: 'https://t.me/gasless_bot/app?startapp=pay_MockExpir1', createdAt: new Date(Date.now() - 40 * 864e5).toISOString(), expiresAt: new Date(Date.now() - 10 * 864e5).toISOString(), expired: true },
        { id: 'MockReq004', amount: 5, note: null, address: contacts[2], link: 'https://t.me/gasless_bot/app?startapp=pay_MockReq004', createdAt: new Date(Date.now() - 45 * 864e5).toISOString(), expiresAt: new Date(Date.now() - 15 * 864e5).toISOString(), expired: true },
      ]
      const page = rows.slice(from, from + limit)
      return HttpResponse.json({ items: page, nextCursor: from + limit < rows.length ? String(from + limit) : null })
    }),
    // Backend contract: an expired request hides address, note and requester; requesterName is an @username or null.
    // A link to a request the server does not know (removed, or a typo in the link).
    http.get('*/api/social/requests/MockGone01', () => HttpResponse.json({ statusCode: 404, message: 'Not Found' }, { status: 404 })),
    http.get('*/api/social/requests/:id', ({ params }) => HttpResponse.json({ id: params.id, amount: params.id === 'MockOpen01' ? null : 25, ...(params.id === 'MockExpir1' ? { address: null, note: null, requesterName: null } : { address: contacts[0], note: 'Dinner on Friday', requesterName: '@alexmorgan' }), expired: params.id === 'MockExpir1', createdAt: new Date(Date.now() - 3600e3).toISOString(), expiresAt: new Date(Date.now() + 6 * 864e5).toISOString() })),
    http.post('*/api/social/receipts', async ({ request }) => {
      const body = await request.json() as { txid: string }
      return HttpResponse.json({ preparedMessageId: null, text: 'Paid 25 USDT', tronscanUrl: `https://tronscan.org/#/transaction/${body.txid}`, amount: 25, from: wallet, to: contacts[0] }, { status: 201 })
    }),
    http.get('*/api/social/directory/me', () => HttpResponse.json({ findable: false, username: 'mock_user', address: null })),
    http.put('*/api/social/directory', async ({ request }) => {
      const body = await request.json() as { findable: boolean, address?: string }
      return HttpResponse.json({ findable: body.findable, username: 'mock_user', address: body.findable ? (body.address ?? wallet) : null })
    }),
    http.get('*/api/social/directory/lookup/:username', ({ params }) => (String(params.username).toLowerCase().startsWith('alex')
      ? HttpResponse.json({ username: 'alex', address: contacts[0] })
      : HttpResponse.json(errorEnvelope(404, 'NOT_FOUND', 'Not found'), { status: 404 }))),
    http.post('*/api/social/invites', () => HttpResponse.json({ link: 'https://t.me/gasless_bot/app', preparedMessageId: null }, { status: 201 })),
    http.get('*/api/social/invites/incoming', () => HttpResponse.json([])),

    // Anything else under /api: say so loudly instead of a silent 404.
    http.all('*/api/*', ({ request }) => {
      console.warn(`[mock] No mock for ${request.method} ${new URL(request.url).pathname}. Add one in src/dev/mock/handlers.ts.`)
      return HttpResponse.json(errorEnvelope(404, 'MOCK_NOT_FOUND', `No mock for ${request.method} ${new URL(request.url).pathname}`), { status: 404 })
    }),
  ]

  const node = FULL_NODE
  const hex = (address: string) => TronWeb.address.toHex(address).toLowerCase()
  const balanceOf = (addressHex: string) => (addressHex.toLowerCase().endsWith(hex(wallet).slice(2)) ? scenario.balances.USDT : 0)

  const chain = [
    http.all(`${node}/*`, () => (scenario.chainDown ? HttpResponse.error() : undefined)),
    http.all(`${node}/*`, async () => {
      await latency(true)
    }),

    // v1 API
    // Paged like TronGrid: `limit` rows, then `meta.fingerprint` for the next page (Activity infinite scroll).
    http.get(`${node}/v1/accounts/:address/transactions/trc20`, ({ params, request }) => {
      const url = new URL(request.url)
      const limit = Number(url.searchParams.get('limit') ?? 20)
      const from = Number(url.searchParams.get('fingerprint') ?? 0)
      if (from > 0 && mockToggles.failOlderPages)
        return HttpResponse.error()
      const all = params.address === wallet ? usdtHistory(scenario, wallet) : []
      const data = all.slice(from, from + limit)
      const next = from + limit < all.length ? String(from + limit) : undefined
      return HttpResponse.json({ data, success: true, meta: { page_size: data.length, ...(next && { fingerprint: next }) } })
    }),
    http.get(`${node}/v1/accounts/:address/transactions`, ({ params }) =>
      HttpResponse.json({ data: params.address === wallet ? trxHistory(scenario, wallet) : [], success: true, meta: { page_size: 3 } })),
    http.get(`${node}/v1/accounts/:address`, ({ params }) => {
      const address = String(params.address)
      const isWallet = address === wallet
      if (isWallet && !scenario.activated)
        return HttpResponse.json({ data: [], success: true, meta: {} })
      return HttpResponse.json({ data: [{ address: hex(address), balance: isWallet ? Math.round(scenario.balances.TRX * 1e6) : 10_000_000, create_time: Date.now() - 90 * 86_400_000 }], success: true, meta: {} })
    }),

    // Full node. TronWeb 6 builds and signs transactions locally; it only needs a block header.
    http.post(`${node}/wallet/getblock`, () => {
      const number = 61_000_000 + Math.floor(Date.now() / 3000) % 1_000_000
      return HttpResponse.json({
        blockID: `${number.toString(16).padStart(16, '0')}${randomTxid().slice(0, 48)}`,
        block_header: { raw_data: { number, timestamp: Date.now() } },
      })
    }),
    http.post(`${node}/wallet/getnowblock`, () => HttpResponse.json({ blockID: randomTxid(), block_header: { raw_data: { number: 61_000_000, timestamp: Date.now() } } })),
    http.post(`${node}/wallet/triggerconstantcontract`, async ({ request }) => {
      const body = await request.json() as { parameter?: string }
      const units = Math.round(balanceOf(body.parameter ?? '') * 1e6)
      return HttpResponse.json({ result: { result: true }, constant_result: [units.toString(16).padStart(64, '0')], energy_used: 935 })
    }),
    // A smart-contract call the node would build. TronWeb checks it against its own
    // arguments (txCheckWithArgs), so it is built exactly like TronWeb's local builder.
    http.post(`${node}/wallet/triggersmartcontract`, async ({ request }) => {
      const args = await request.json() as { owner_address: string, contract_address: string, function_selector?: string, parameter?: string, data?: string, call_value?: number, fee_limit?: number }
      const data = args.data ?? `${tronUtils.ethersUtils.keccak256(new TextEncoder().encode(args.function_selector ?? '')).slice(2, 10)}${args.parameter ?? ''}`
      const value: Record<string, unknown> = { data, owner_address: args.owner_address, contract_address: args.contract_address }
      if (args.call_value)
        value.call_value = args.call_value
      const now = Date.now()
      const number = 61_000_000 + Math.floor(now / 3000) % 1_000_000
      const transaction = {
        visible: false,
        txID: '',
        raw_data_hex: '',
        raw_data: {
          contract: [{ parameter: { value, type_url: 'type.googleapis.com/protocol.TriggerSmartContract' }, type: 'TriggerSmartContract' }],
          ref_block_bytes: number.toString(16).slice(-4).padStart(4, '0'),
          ref_block_hash: randomTxid().slice(0, 16),
          expiration: now + 60_000,
          timestamp: now,
          ...(args.fee_limit ? { fee_limit: args.fee_limit } : {}),
        },
      }
      const pb = tronUtils.transaction.txJsonToPb(transaction as never)
      transaction.txID = tronUtils.transaction.txPbToTxID(pb).replace(/^0x/, '')
      transaction.raw_data_hex = tronUtils.transaction.txPbToRawDataHex(pb).toLowerCase()
      return HttpResponse.json({ result: { result: true }, transaction })
    }),
    // extendExpiration (batch transfers sign with a 6 h expiry) asks the node for the new txID.
    http.post(`${node}/wallet/getsignweight`, async ({ request }) => {
      const transaction = await request.json() as { txID?: string, raw_data_hex?: string, raw_data: unknown }
      const pb = tronUtils.transaction.txJsonToPb(transaction as never)
      transaction.txID = tronUtils.transaction.txPbToTxID(pb).replace(/^0x/, '')
      transaction.raw_data_hex = tronUtils.transaction.txPbToRawDataHex(pb).toLowerCase()
      return HttpResponse.json({ result: {}, permission: {}, transaction: { result: { result: true }, transaction } })
    }),
    http.post(`${node}/wallet/getaccountresource`, () => HttpResponse.json({ freeNetLimit: 600, NetLimit: 0, EnergyLimit: 0, TotalEnergyLimit: 90_000_000_000 })),
    http.post(`${node}/wallet/getaccountnet`, () => HttpResponse.json({ freeNetLimit: 600, freeNetUsed: 0 })),
    http.post(`${node}/wallet/getaccount`, () => HttpResponse.json({ address: hex(wallet), balance: Math.round(scenario.balances.TRX * 1e6) })),
    http.post(`${node}/wallet/broadcasttransaction`, async ({ request }) => {
      const body = await request.json() as { txID?: string }
      if (scenario.outcomeUnknown)
        return HttpResponse.error()
      return HttpResponse.json({ result: true, txid: body.txID })
    }),
    http.post(`${node}/wallet/gettransactioninfobyid`, async ({ request }) => {
      const { value } = await request.json() as { value: string }
      if (!seen.has(value))
        seen.set(value, Date.now())
      // Fixture history rows (abab…/cdcd…) are long in a block; only fresh sends wait 3 s.
      const fixture = /^(?:ab|cd){30}\d{4}$/.test(value)
      if (scenario.outcomeUnknown || devOptions.txstatus === 'pending' || (!fixture && Date.now() - seen.get(value)! < 3_000))
        return HttpResponse.json({})
      if (devOptions.txstatus === 'failed')
        return HttpResponse.json({ id: value, blockNumber: 61_000_123, blockTimeStamp: Date.now(), fee: 8_345_000, result: 'FAILED', receipt: { result: 'OUT_OF_ENERGY', energy_fee: 8_345_000 } })
      return HttpResponse.json({ id: value, blockNumber: 61_000_123, blockTimeStamp: Date.now(), fee: 3_450_000, receipt: { result: 'SUCCESS', energy_usage_total: 64_285, energy_fee: 3_450_000 } })
    }),
    // The two node lookups must agree: `?txstatus=pending` keeps the tx unknown and
    // `?txstatus=failed` reports REVERT, the same verdict gettransactioninfobyid gives.
    http.post(`${node}/wallet/gettransactionbyid`, async ({ request }) => {
      const { value } = await request.json() as { value: string }
      if (scenario.outcomeUnknown || devOptions.txstatus === 'pending')
        return HttpResponse.json({})
      return HttpResponse.json({ txID: value, ret: [{ contractRet: devOptions.txstatus === 'failed' ? 'REVERT' : 'SUCCESS' }] })
    }),
    http.all(`${node}/*`, ({ request }) => {
      console.warn(`[mock] No TronGrid mock for ${request.method} ${new URL(request.url).pathname}. Add one in src/dev/mock/handlers.ts.`)
      return HttpResponse.json({ Error: 'not mocked' }, { status: 404 })
    }),
  ]

  // The deploy check (handleNewRelease) would reload every fresh tab once: no deploys here.
  const local = [http.get('/RELEASE', () => new HttpResponse(null, { status: 404 }))]

  // Last: same-origin files (locales, images) load normally; any other origin is refused.
  const rest = [
    http.all('*', ({ request }) => {
      if (new URL(request.url).origin === window.location.origin)
        return undefined
      console.warn(`[mock] Blocked external request in mock mode: ${request.method} ${request.url}`)
      return HttpResponse.error()
    }),
  ]

  return [...local, ...api, ...chain, ...rest]
}
