import type { WalletAdapterLike } from '../adapter-signer'
import type { Transaction } from '../types'
import { TronWeb, Trx, utils } from 'tronweb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildUsdtTransfer, EXTERNAL_EXPIRATION_MS, EXTERNAL_FEE_LIMIT_SUN, RELAY_FEE_LIMIT_SUN } from '@/kernel/tron/model/builders'
import { createAdapterSigner } from '../adapter-signer'
import { createMnemonicSigner } from '../mnemonic'
import { honestSign, mockNode, newAccount, RECIPIENT } from './fixtures'

const me = newAccount()
const stranger = newAccount()

function fakeWallet(overrides: Partial<WalletAdapterLike> = {}): WalletAdapterLike {
  return {
    address: me.address,
    signTransaction: honestSign(me.privateKey),
    signMessage: async message => Trx.signMessageV2(message, me.privateKey),
    ...overrides,
  }
}

function unsigned() {
  return buildUsdtTransfer(me.address, RECIPIENT, 3, {
    feeLimitSun: EXTERNAL_FEE_LIMIT_SUN,
    expirationMs: EXTERNAL_EXPIRATION_MS,
    local: true,
  })
}

async function rejection(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise
  }
  catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

describe('external (adapter) signer', () => {
  beforeEach(() => {
    mockNode()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('signs through the wallet and verifies the answer', async () => {
    const tx = await unsigned()
    const signer = createAdapterSigner('tronlink', me.address, fakeWallet())
    const signed = await signer.signTransaction(tx)
    expect(Trx.ecRecover(signed)).toBe(me.address)
    expect(signed.txID).toBe(tx.txID)
    expect(signer.external).toBe(true)
  })

  it('hands the wallet a copy: in-place mutation by the wallet does not leak', async () => {
    const tx = await unsigned()
    const wallet = fakeWallet({
      signTransaction: async (given: Transaction) => utils.crypto.signTransaction(me.privateKey, given),
    })
    await createAdapterSigner('tronlink', me.address, wallet).signTransaction(tx)
    expect((tx as { signature?: unknown }).signature).toBeUndefined()
  })

  it('maps a refusal to WALLET_REJECTED', async () => {
    const tx = await unsigned()
    const wallet = fakeWallet({
      signTransaction: async () => {
        throw new Error('User rejected the request.')
      },
    })
    expect(await rejection(createAdapterSigner('walletconnect', me.address, wallet).signTransaction(tx))).toBe('WALLET_REJECTED')
  })

  it('rejects a wallet that alters the tx', async () => {
    const tx = await unsigned()
    const wallet = fakeWallet({
      signTransaction: async (given: Transaction) => {
        const other = await buildUsdtTransfer(me.address, stranger.address, 3, { feeLimitSun: EXTERNAL_FEE_LIMIT_SUN, local: true })
        void given
        return utils.crypto.signTransaction(me.privateKey, other)
      },
    })
    expect(await rejection(createAdapterSigner('tronlink', me.address, wallet).signTransaction(tx))).toBe('WALLET_ALTERED_TX')
  })

  it('times out when the wallet never answers', async () => {
    const tx = await unsigned()
    const wallet = fakeWallet({ signTransaction: () => new Promise(() => {}) })
    const signer = createAdapterSigner('walletconnect', me.address, wallet, { timeoutMs: 20 })
    expect(await rejection(signer.signTransaction(tx))).toBe('WALLET_TIMEOUT')
  })

  it('stops waiting on Cancel', async () => {
    const tx = await unsigned()
    const wallet = fakeWallet({ signTransaction: () => new Promise(() => {}) })
    const controller = new AbortController()
    const pending = createAdapterSigner('walletconnect', me.address, wallet).signTransaction(tx, { signal: controller.signal })
    controller.abort()
    expect(await rejection(pending)).toBe('WALLET_CANCELLED')
  })

  it('refuses when the wallet switched account', async () => {
    const tx = await unsigned()
    const wallet = fakeWallet({ address: stranger.address })
    expect(await rejection(createAdapterSigner('tronlink', me.address, wallet).signTransaction(tx))).toBe('WALLET_NOT_CONNECTED')
  })

  it('verifies message signatures', async () => {
    const signer = createAdapterSigner('tronlink', me.address, fakeWallet())
    const signature = await signer.signMessage!('hello')
    expect(Trx.verifyMessageV2('hello', signature)).toBe(me.address)
    const liar = createAdapterSigner('tronlink', me.address, fakeWallet({
      signMessage: async message => Trx.signMessageV2(message, stranger.privateKey),
    }))
    expect(await rejection(liar.signMessage!('hello'))).toBe('WALLET_WRONG_SIGNER')
  })
})

describe('mnemonic signer', () => {
  beforeEach(() => {
    mockNode()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('produces exactly what tronWeb.trx.sign(tx, key) produced before', async () => {
    const tx = await buildUsdtTransfer(me.address, RECIPIENT, 7, { feeLimitSun: RELAY_FEE_LIMIT_SUN })
    const signer = createMnemonicSigner(me.privateKey)
    expect(signer.address).toBe(me.address)
    expect(signer.external).toBe(false)
    const viaSigner = await signer.signTransaction(structuredClone(tx))
    const legacy = await new TronWeb({ fullHost: 'http://127.0.0.1:1', privateKey: me.privateKey }).trx.sign(structuredClone(tx))
    expect(viaSigner).toEqual(legacy)
  })

  it('refuses a tx of another owner (TronWeb check kept)', async () => {
    const tx = await buildUsdtTransfer(stranger.address, RECIPIENT, 7, { feeLimitSun: RELAY_FEE_LIMIT_SUN })
    await expect(createMnemonicSigner(me.privateKey).signTransaction(tx)).rejects.toThrow(/does not match/)
  })
})
