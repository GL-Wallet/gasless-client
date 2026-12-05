import type { PayDeps, PricedRequest } from '../model/usePayRequest'
import type { TransferOutcome } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNode, RECIPIENT } from '@/kernel/signer/__tests__/fixtures'
import { SignerError } from '@/kernel/signer/errors'
import { runExclusive } from '../checks/model/exclusive'
import { amountNumberToUnits, amountTextToUnits, balancePresetText, normalizeTypedAmount, unitsToApiAmount } from '../model/amount'
import { isPayableAmount } from '../model/paid-requests'
import { usePayFlowStore } from '../model/pay-request-flow'
import { isPaying, payRequest, payRequestSteps } from '../model/usePayRequest'

const chain = vi.hoisted(() => ({ getCheckChainState: vi.fn() }))
vi.mock('../checks/model/chain', () => chain)
const api = vi.hoisted(() => ({ transfer: vi.fn(), transferInfo: vi.fn() }))
vi.mock('@/kernel/api', () => ({ api }))

describe('social amounts use integer base units (issue 2)', () => {
  it('typed text: one "," or "." separator', () => {
    expect(normalizeTypedAmount('12,5')).toBe('12.5')
    expect(normalizeTypedAmount('12.50')).toBe('12.50')
    expect(normalizeTypedAmount('0.')).toBe('0.')
    expect(normalizeTypedAmount('.')).toBe('0.')
    expect(normalizeTypedAmount('007')).toBe('7')
    expect(normalizeTypedAmount('')).toBe('')
  })
  it('refuses grouped or spaced text instead of guessing', () => {
    expect(normalizeTypedAmount('1,000.5')).toBeNull()
    expect(normalizeTypedAmount('1 000,5')).toBeNull()
    expect(normalizeTypedAmount('1.000.000')).toBeNull()
    expect(normalizeTypedAmount('-1')).toBeNull()
    expect(normalizeTypedAmount('1e3')).toBeNull()
  })
  it('refuses a 7th decimal and a 10th integer digit', () => {
    expect(normalizeTypedAmount('1.123456')).toBe('1.123456')
    expect(normalizeTypedAmount('1.1234567')).toBeNull()
    expect(normalizeTypedAmount('1234567890')).toBeNull()
  })
  it('compares exactly: 0.1 + 0.2 is 0.3 in units', () => {
    expect(amountTextToUnits('0.1') + amountTextToUnits('0.2')).toBe(amountTextToUnits('0.3'))
    expect(amountTextToUnits('1.005')).toBe(1_005_000)
    expect(amountTextToUnits('0.')).toBe(0)
    expect(amountTextToUnits('12.')).toBe(12_000_000)
    expect(unitsToApiAmount(1_005_000)).toBe(1.005)
  })
  it('max preset is the exact balance', () => {
    expect(balancePresetText(1250.75)).toBe('1250.75')
    expect(balancePresetText(0.29)).toBe('0.29')
    expect(balancePresetText(1.005)).toBe('1.005')
    expect(balancePresetText(0.000001)).toBe('0.000001')
  })
  it('a request amount must be whole base units', () => {
    expect(amountNumberToUnits(0.3)).toBe(300_000)
    expect(amountNumberToUnits(0.1 + 0.2)).toBeNull()
    expect(amountNumberToUnits(1e-7)).toBeNull()
    expect(amountNumberToUnits(Number.NaN)).toBeNull()
    expect(amountNumberToUnits(-1)).toBeNull()
    expect(amountNumberToUnits('5')).toBeNull()
    expect(isPayableAmount(25.5)).toBe(true)
    expect(isPayableAmount(0)).toBe(false)
    expect(isPayableAmount(0.1 + 0.2)).toBe(false)
    expect(isPayableAmount(1e10)).toBe(false)
  })
})

const REQUEST: PricedRequest = {
  id: 'req0000001',
  amount: 25.5,
  address: 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf',
  createdAt: new Date().toISOString(),
  expired: false,
} as PricedRequest
const FEE = { address: 'TDeposit', fee: 3.5, optimization: true }

function deps(over: Partial<PayDeps> = {}): PayDeps {
  return {
    external: true,
    obtainSigner: vi.fn(async () => ({ external: true }) as never),
    getRequest: vi.fn(async () => REQUEST),
    transferUsdt: vi.fn(async () => ({ status: 'success', txid: 'tx1' }) as const),
    changedMessage: 'changed',
    ...over,
  }
}

describe('paying a request (issue 3)', () => {
  beforeEach(() => usePayFlowStore.setState({ flows: {} }))

  it('pays once and records the sent flow', async () => {
    const d = deps()
    expect(await payRequest(REQUEST, FEE, d)).toEqual({ kind: 'sent', txid: 'tx1' })
    expect(usePayFlowStore.getState().flows[REQUEST.id]).toMatchObject({ phase: 'sent', txid: 'tx1' })
    expect(d.transferUsdt).toHaveBeenCalledWith(expect.objectContaining({ transferAmount: 25.5, transactionFee: 3.5, depositAddress: 'TDeposit' }))
  })

  it('an open request (server amount null) pays the amount the payer typed', async () => {
    const id = 'req-open-1'
    const d = deps({ getRequest: vi.fn(async () => ({ ...REQUEST, id, amount: null })) })
    expect(await payRequest({ ...REQUEST, id, amount: 7 }, FEE, { ...d, openAmount: true })).toEqual({ kind: 'sent', txid: 'tx1' })
    expect(d.transferUsdt).toHaveBeenCalledWith(expect.objectContaining({ transferAmount: 7 }))
    expect(usePayFlowStore.getState().flows[id]).toMatchObject({ phase: 'sent', amount: 7 })
  })

  it('an open request that gained a fixed amount meanwhile is refused (nothing sent)', async () => {
    const id = 'req-open-2'
    const d = deps({ getRequest: vi.fn(async () => ({ ...REQUEST, id, amount: 7 })) })
    expect(await payRequest({ ...REQUEST, id, amount: 7 }, FEE, { ...d, openAmount: true })).toMatchObject({ kind: 'outcome', maybePaid: false })
    expect(d.transferUsdt).not.toHaveBeenCalled()
  })

  it('a fixed request that became open is refused too', async () => {
    const id = 'req-open-3'
    const d = deps({ getRequest: vi.fn(async () => ({ ...REQUEST, id, amount: null })) })
    expect(await payRequest({ ...REQUEST, id }, FEE, d)).toMatchObject({ kind: 'outcome', maybePaid: false })
    expect(d.transferUsdt).not.toHaveBeenCalled()
  })

  it('refuses a second payment while the first runs (double tap, remount)', async () => {
    let finish!: () => void
    const d = deps({ transferUsdt: vi.fn(() => new Promise<TransferOutcome>((r) => {
      finish = () => r({ status: 'success', txid: 'tx1' })
    })) })
    const first = payRequest(REQUEST, FEE, d)
    expect(await payRequest(REQUEST, FEE, d)).toEqual({ kind: 'busy' })
    await vi.waitFor(() => expect(d.transferUsdt).toHaveBeenCalledTimes(1))
    expect(isPaying(REQUEST.id)).toBe(true)
    finish()
    await first
    expect(d.transferUsdt).toHaveBeenCalledTimes(1)
    expect(isPaying(REQUEST.id)).toBe(false)
  })

  it('refuses while the stored flow says paying', async () => {
    usePayFlowStore.getState().set(REQUEST.id, { phase: 'paying' })
    expect(await payRequest(REQUEST, FEE, deps())).toEqual({ kind: 'busy' })
  })

  it('connected wallet: cancel goes back to the review, nothing reported', async () => {
    const d = deps({ transferUsdt: vi.fn(async () => ({ status: 'rejected', error: new SignerError('WALLET_CANCELLED', 'x') }) as const) })
    expect(await payRequest(REQUEST, FEE, d)).toEqual({ kind: 'cancelled' })
    expect(usePayFlowStore.getState().flows[REQUEST.id]).toEqual({ phase: 'idle' })
  })

  it('connected wallet: a session that ended is a sheet error with Reconnect', async () => {
    const d = deps({ obtainSigner: vi.fn(async () => {
      throw new SignerError('WALLET_NOT_CONNECTED', 'gone')
    }) })
    const step = await payRequest(REQUEST, FEE, d)
    expect(step).toMatchObject({ kind: 'signError', error: { code: 'WALLET_NOT_CONNECTED' } })
    expect(d.transferUsdt).not.toHaveBeenCalled()
  })

  it('connected wallet: a refused signature stays in the sheet', async () => {
    const d = deps({ transferUsdt: vi.fn(async () => ({ status: 'rejected', error: new SignerError('WALLET_REJECTED', 'no') }) as const) })
    expect(await payRequest(REQUEST, FEE, d)).toMatchObject({ kind: 'signError', error: { code: 'WALLET_REJECTED' } })
  })

  it('in-app wallet: not connected goes to reconnect', async () => {
    const d = deps({ external: false, obtainSigner: vi.fn(async () => {
      throw new SignerError('WALLET_NOT_CONNECTED', 'gone')
    }) })
    expect(await payRequest(REQUEST, FEE, d)).toEqual({ kind: 'reconnect' })
  })

  it('a request that changed is refused before anything is signed', async () => {
    const d = deps({ getRequest: vi.fn(async () => ({ ...REQUEST, amount: 99 })) })
    const step = await payRequest(REQUEST, FEE, d)
    expect(step).toMatchObject({ kind: 'outcome', maybePaid: false, outcome: { status: 'failed' } })
    expect(d.transferUsdt).not.toHaveBeenCalled()
  })

  it('an unknown outcome is never failed and blocks a repeat', async () => {
    const d = deps({ transferUsdt: vi.fn(async () => ({ status: 'indeterminate', error: new Error('timeout'), txid: 'tx9' }) as const) })
    expect(await payRequest(REQUEST, FEE, d)).toMatchObject({ kind: 'outcome', maybePaid: true, outcome: { status: 'unknown', txid: 'tx9' } })
  })

  it('signs payment + fee, or one payment when optimisation is off', () => {
    expect(payRequestSteps(REQUEST, FEE).map(s => s.purpose)).toEqual(['payment', 'fee'])
    expect(payRequestSteps(REQUEST, { ...FEE, optimization: false }).map(s => s.purpose)).toEqual(['payment'])
    expect(payRequestSteps(REQUEST, undefined).map(s => s.purpose)).toEqual(['payment'])
  })
})

describe('check guards', () => {
  it('create check: one at a time', async () => {
    let finish!: () => void
    const job = vi.fn(() => new Promise<void>(r => (finish = r)))
    const first = runExclusive(job)
    expect(await runExclusive(job)).toBe(false)
    finish()
    expect(await first).toBe(true)
    expect(job).toHaveBeenCalledTimes(1)
    expect(await runExclusive(async () => {})).toBe(true)
  })

  it('claim / reclaim: one sweep per check at a time', async () => {
    const { sweepCheck } = await import('../checks/model/sweep')
    const { generateCheckKey } = await import('../checks/model/check-key')
    const key = generateCheckKey().privateKey
    let finish!: (v: unknown) => void
    chain.getCheckChainState.mockImplementationOnce(() => new Promise(r => (finish = r)))
    const first = sweepCheck({ checkKey: key, to: REQUEST.address, userId: 'u' })
    expect(await sweepCheck({ checkKey: key, to: REQUEST.address, userId: 'u' })).toEqual({ status: 'busy' })
    finish({ exists: false })
    expect(await first).toEqual({ status: 'empty' })
    chain.getCheckChainState.mockResolvedValueOnce({ exists: false })
    expect(await sweepCheck({ checkKey: key, to: REQUEST.address, userId: 'u' })).toEqual({ status: 'empty' })
  })

  it('sweep: the error envelope decides refused vs unknown', async () => {
    const { sweepCheck } = await import('../checks/model/sweep')
    const { generateCheckKey } = await import('../checks/model/check-key')
    mockNode() // offline: blocks are local, the USDT call is built locally
    const envelope = (status: number, outcome: string) => Object.assign(new AxiosError('x'), { response: { status, data: { outcome } } })
    for (const [status, outcome, expected] of [[503, 'NOT_SENT', 'rejected'], [400, 'UNKNOWN', 'indeterminate'], [409, 'UNKNOWN', 'indeterminate']] as const) {
      chain.getCheckChainState.mockResolvedValueOnce({ exists: true, trxSun: 50_000_000, trx: 50, usdtUnits: '5000000', usdt: 5 })
      api.transferInfo.mockResolvedValueOnce({ address: RECIPIENT, fee: 3, optimization: true })
      api.transfer.mockRejectedValueOnce(envelope(status, outcome))
      const result = await sweepCheck({ checkKey: generateCheckKey().privateKey, to: RECIPIENT, userId: 'u' })
      expect(result.status).toBe(expected)
    }
  })
})

describe('paying a request: the signed fee quote (spec 009 §3)', () => {
  beforeEach(() => usePayFlowStore.setState({ flows: {} }))
  const expired = { ...FEE, quoteId: 'q-old', quoteExpiresAt: new Date(Date.now() - 1000).toISOString() }

  it('sends the quote id with a fresh quote, without refetching', async () => {
    const fresh = { ...FEE, quoteId: 'q-1', quoteExpiresAt: new Date(Date.now() + 5 * 60_000).toISOString() }
    const d = deps({ getTransferInfo: vi.fn() })
    await payRequest(REQUEST, fresh, d)
    expect(d.getTransferInfo).not.toHaveBeenCalled()
    expect(d.transferUsdt).toHaveBeenCalledWith(expect.objectContaining({ quoteId: 'q-1' }))
  })

  it('an expired quote is fetched again and its id used', async () => {
    const d = deps({ getTransferInfo: vi.fn(async () => ({ ...FEE, quoteId: 'q-new' })) })
    expect(await payRequest(REQUEST, expired, d)).toEqual({ kind: 'sent', txid: 'tx1' })
    expect(d.transferUsdt).toHaveBeenCalledWith(expect.objectContaining({ quoteId: 'q-new', transactionFee: 3.5 }))
  })

  it('a fee that rose is not signed: FEE_TOO_LOW, nothing sent', async () => {
    const d = deps({ getTransferInfo: vi.fn(async () => ({ ...FEE, fee: 7.25, quoteId: 'q-new' })) })
    const step = await payRequest(REQUEST, expired, d)
    expect(step).toMatchObject({ kind: 'outcome', maybePaid: false, outcome: { status: 'failed', error: { code: 'FEE_TOO_LOW', details: { requiredFee: 7.25 } } } })
    expect(d.transferUsdt).not.toHaveBeenCalled()
  })

  it('a failed quote fetch is "not sent", never unknown', async () => {
    const d = deps({ getTransferInfo: vi.fn(async () => {
      throw new Error('offline')
    }) })
    expect(await payRequest(REQUEST, expired, d)).toMatchObject({ kind: 'outcome', maybePaid: false, outcome: { status: 'failed' } })
    expect(d.transferUsdt).not.toHaveBeenCalled()
  })
})

describe('paying a request after a backed-out passcode (review finding)', () => {
  beforeEach(() => usePayFlowStore.setState({ flows: {} }))
  afterEach(() => vi.restoreAllMocks())

  it('a passcode that never settles does not block the request for the session', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    const abandoned = deps({ obtainSigner: vi.fn(() => new Promise<never>(() => {})) })
    void payRequest({ ...REQUEST, id: 'req-backout' }, FEE, abandoned)
    // A double tap right away is ignored...
    expect(await payRequest({ ...REQUEST, id: 'req-backout' }, FEE, deps())).toEqual({ kind: 'busy' })
    // ...a tap after coming back from the passcode screen pays.
    now.mockReturnValue(1_005_000)
    expect(await payRequest({ ...REQUEST, id: 'req-backout' }, FEE, deps())).toEqual({ kind: 'sent', txid: 'tx1' })
  })

  it('an abandoned attempt whose signer arrives late does not pay a second time', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(2_000_000)
    let lateSigner!: (s: never) => void
    const late = deps({ obtainSigner: vi.fn(() => new Promise<never>((r) => {
      lateSigner = r
    })) })
    const first = payRequest({ ...REQUEST, id: 'req-late' }, FEE, late)
    now.mockReturnValue(2_010_000)
    const second = deps()
    expect(await payRequest({ ...REQUEST, id: 'req-late' }, FEE, second)).toEqual({ kind: 'sent', txid: 'tx1' })
    lateSigner({ external: true } as never)
    expect(await first).toEqual({ kind: 'busy' })
    expect(late.transferUsdt).not.toHaveBeenCalled()
  })
})

describe('requester name (spoofing hardening)', () => {
  it('keeps an @username and drops anything else', async () => {
    const { normaliseRequest } = await import('../model/api')
    const base = { ...REQUEST, requesterName: null }
    expect(normaliseRequest({ ...base, requesterName: '@alex_morgan' }).requesterName).toBe('@alex_morgan')
    expect(normaliseRequest({ ...base, requesterName: 'Alex Morgan' }).requesterName).toBeNull()
    expect(normaliseRequest({ ...base, requesterName: '@ab' }).requesterName).toBeNull()
    expect(normaliseRequest({ ...base, requesterName: '@Binance Support' }).requesterName).toBeNull()
    expect(normaliseRequest(base).requesterName).toBeNull()
  })
})
