import type { Transaction } from '@/kernel/signer'
import { decodeUsdtCall, DEPOSIT, honestSign, mockNode, newAccount, RECIPIENT } from '@/kernel/signer/__tests__/fixtures'
import { createAdapterSigner } from '@/kernel/signer/adapter-signer'
import { createMnemonicSigner } from '@/kernel/signer/mnemonic'
import { MIN_TIME_LEFT_MS } from '@/kernel/signer/verify'
import { tronService } from '@/kernel/tron'
import { buildUsdtTransfer, EXTERNAL_FEE_LIMIT_SUN, RELAY_FEE_LIMIT_SUN } from '@/kernel/tron/model/builders'
import { AxiosError } from 'axios'
import { Trx, utils } from 'tronweb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSigningProgress } from '../model/signing'
import { executeUsdtTransfer } from '../transfer/model/useUsdtTransfer'

const api = vi.hoisted(() => ({
  transfer: vi.fn(),
  transferAnonymous: vi.fn(),
  getEnergyRequirementsByAddress: vi.fn(),
}))
vi.mock('@/kernel/api', () => ({ api }))
vi.mock('@/entities/user', () => ({ useUser: () => null }))

const me = newAccount()
const FEE_TRX = 3.5

function walletSigner(sign: (tx: Transaction, n: number) => Promise<unknown>) {
  let n = 0
  return createAdapterSigner('walletconnect', me.address, {
    address: me.address,
    signTransaction: tx => sign(tx, ++n),
  })
}

function props(signer: ReturnType<typeof walletSigner>) {
  return {
    recipientAddress: RECIPIENT,
    depositAddress: DEPOSIT,
    transferAmount: 25.5,
    transactionFee: FEE_TRX,
    signer,
    optimization: true,
  }
}

describe('uSDT relay transfer with a connected wallet', () => {
  beforeEach(() => {
    mockNode()
    vi.spyOn(tronService, 'getAccountEnergy').mockResolvedValue(0)
    api.getEnergyRequirementsByAddress.mockResolvedValue(65_000)
    api.transferAnonymous.mockResolvedValue({ txid: 'relay-txid' })
    api.transfer.mockResolvedValue({ txid: 'relay-txid' })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
    api.transfer.mockReset()
    api.transferAnonymous.mockReset()
  })

  it('asks for the payment then the fee, verifies both, and POSTs them unchanged', async () => {
    const prompts: string[] = []
    const signer = walletSigner(async (tx, n) => {
      prompts.push(useSigningProgress.getState().request?.purpose ?? '?')
      expect(n).toBe(prompts.length)
      return honestSign(me.privateKey)(tx)
    })

    const outcome = await executeUsdtTransfer(null, props(signer))

    expect(outcome).toEqual({ status: 'success', txid: 'relay-txid' })
    expect(prompts).toEqual(['payment', 'fee'])
    expect(useSigningProgress.getState().request).toBeUndefined()
    expect(api.transfer).not.toHaveBeenCalled()
    expect(api.transferAnonymous).toHaveBeenCalledTimes(1)

    const { signedUsdtTransaction: usdt, signedTrxTransaction: fee } = api.transferAnonymous.mock.calls[0][0]
    expect(Trx.ecRecover(usdt)).toBe(me.address)
    expect(Trx.ecRecover(fee)).toBe(me.address)
    expect(utils.transaction.txCheck(usdt)).toBe(true)
    expect(utils.transaction.txCheck(fee)).toBe(true)

    const call = decodeUsdtCall(usdt)
    expect(call).toMatchObject({ selector: 'a9059cbb', to: RECIPIENT, amount: 25_500_000n, owner: me.address })
    expect(usdt.raw_data.fee_limit).toBe(EXTERNAL_FEE_LIMIT_SUN)
    // ~15 min to sign both and reach the relay.
    expect(usdt.raw_data.expiration - Date.now()).toBeGreaterThan(14 * 60 * 1000)

    const feeValue = fee.raw_data.contract[0].parameter.value as { amount: number, to_address: string, owner_address: string }
    expect(feeValue.amount).toBe(3_500_000)
    expect(utils.address.fromHex(feeValue.to_address)).toBe(DEPOSIT)
    expect(utils.address.fromHex(feeValue.owner_address)).toBe(me.address)
  })

  it('sends nothing when the wallet refuses the fee', async () => {
    const signer = walletSigner(async (tx, n) => {
      if (n === 2)
        throw new Error('User rejected')
      return honestSign(me.privateKey)(tx)
    })
    const outcome = await executeUsdtTransfer(null, props(signer))
    expect(outcome.status).toBe('rejected')
    expect((outcome as { error: { code: string } }).error.code).toBe('WALLET_REJECTED')
    expect(api.transferAnonymous).not.toHaveBeenCalled()
  })

  it('sends nothing when the wallet alters the fee tx', async () => {
    const signer = walletSigner(async (tx, n) => {
      if (n === 2) {
        const other = await buildUsdtTransfer(me.address, RECIPIENT, 1, { feeLimitSun: EXTERNAL_FEE_LIMIT_SUN, local: true })
        return utils.crypto.signTransaction(me.privateKey, other)
      }
      return honestSign(me.privateKey)(tx)
    })
    const outcome = await executeUsdtTransfer(null, props(signer))
    expect((outcome as { error: { code: string } }).error.code).toBe('WALLET_ALTERED_TX')
    expect(api.transferAnonymous).not.toHaveBeenCalled()
  })

  it('sends nothing when the second approval took too long', async () => {
    let paymentExpiry = 0
    const signer = walletSigner(async (tx, n) => {
      if (n === 1)
        paymentExpiry = tx.raw_data.expiration
      if (n === 2) {
        // The user comes back 14 minutes later: the payment tx is about to expire.
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(paymentExpiry - MIN_TIME_LEFT_MS + 1000)
      }
      return honestSign(me.privateKey)(tx)
    })
    const outcome = await executeUsdtTransfer(null, props(signer))
    expect((outcome as { error: { code: string } }).error.code).toBe('WALLET_TX_EXPIRING')
    expect(api.transferAnonymous).not.toHaveBeenCalled()
  })

  it('reports "may be sent" (not failed) when the relay call times out', async () => {
    api.transferAnonymous.mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED'))
    const signer = walletSigner(async tx => honestSign(me.privateKey)(tx))
    const outcome = await executeUsdtTransfer(null, props(signer))
    expect(outcome.status).toBe('indeterminate')
    expect((outcome as { txid?: string }).txid).toMatch(/^[0-9a-f]{64}$/)
  })

  it('uses the Telegram user route when there is a user', async () => {
    const signer = walletSigner(async tx => honestSign(me.privateKey)(tx))
    await executeUsdtTransfer({ id: 'u1' }, props(signer))
    expect(api.transfer).toHaveBeenCalledWith('u1', expect.objectContaining({ signedUsdtTransaction: expect.any(Object) }))
    expect(api.transferAnonymous).not.toHaveBeenCalled()
  })
})

describe('uSDT relay transfer with the in-app wallet (unchanged)', () => {
  beforeEach(() => {
    mockNode()
    vi.spyOn(tronService, 'getAccountEnergy').mockResolvedValue(0)
    api.getEnergyRequirementsByAddress.mockResolvedValue(65_000)
    api.transfer.mockResolvedValue({ txid: 'relay-txid' })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    api.transfer.mockReset()
  })

  it('needs the Telegram user, as before', async () => {
    const outcome = await executeUsdtTransfer(null, { ...props(walletSigner(async () => null)), signer: createMnemonicSigner(me.privateKey) })
    expect(outcome.status).toBe('rejected')
  })

  it('signs locally with the old parameters and POSTs /transfer/:id', async () => {
    const signer = createMnemonicSigner(me.privateKey)
    const outcome = await executeUsdtTransfer({ id: 'u1' }, { ...props(walletSigner(async () => null)), signer })
    expect(outcome).toEqual({ status: 'success', txid: 'relay-txid' })
    expect(useSigningProgress.getState().request).toBeUndefined()
    const [id, payload] = api.transfer.mock.calls[0]
    expect(id).toBe('u1')
    const usdt = payload.signedUsdtTransaction
    expect(usdt.raw_data.fee_limit).toBe(RELAY_FEE_LIMIT_SUN)
    // 10 min: the backend refuses under 2 min left (TX_EXPIRES_SOON).
    expect(usdt.raw_data.expiration - Date.now()).toBeGreaterThan(9 * 60 * 1000)
    expect(payload.signedTrxTransaction.raw_data.expiration - Date.now()).toBeGreaterThan(9 * 60 * 1000)
    expect(Trx.ecRecover(usdt)).toBe(me.address)
    expect(Trx.ecRecover(payload.signedTrxTransaction)).toBe(me.address)
  })
})

describe('relay answers of spec 009', () => {
  beforeEach(() => {
    mockNode()
    vi.spyOn(tronService, 'getAccountEnergy').mockResolvedValue(0)
    api.getEnergyRequirementsByAddress.mockResolvedValue(65_000)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    api.transfer.mockReset()
  })

  it('sends the signed fee quote back with the transfer', async () => {
    api.transfer.mockResolvedValue({ txid: 'relay-txid' })
    const signer = createMnemonicSigner(me.privateKey)
    await executeUsdtTransfer({ id: 'u1' }, { ...props(walletSigner(async () => null)), signer, quoteId: 'q-1' })
    expect(api.transfer.mock.calls[0][1].quoteId).toBe('q-1')
  })

  it('202 PENDING is "being confirmed" with the USDT txid, never success or failed', async () => {
    api.transfer.mockResolvedValue({ status: 'PENDING', code: 'OUTCOME_UNKNOWN', txid: 'pending-tx', usdtTxHash: 'pending-tx', operationId: 'op' })
    const signer = createMnemonicSigner(me.privateKey)
    const outcome = await executeUsdtTransfer({ id: 'u1' }, { ...props(walletSigner(async () => null)), signer })
    expect(outcome).toMatchObject({ status: 'indeterminate', txid: 'pending-tx' })
  })

  it('a 2xx without a txid is not a success', async () => {
    api.transfer.mockResolvedValue({})
    const signer = createMnemonicSigner(me.privateKey)
    const outcome = await executeUsdtTransfer({ id: 'u1' }, { ...props(walletSigner(async () => null)), signer })
    expect(outcome.status).toBe('indeterminate')
  })
})
