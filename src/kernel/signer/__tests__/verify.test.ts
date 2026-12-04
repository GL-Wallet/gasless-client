import type { SignerError } from '../errors'
import type { Transaction } from '../types'
import { buildTrxTransfer, buildUsdtTransfer, EXTERNAL_EXPIRATION_MS, EXTERNAL_FEE_LIMIT_SUN } from '@/kernel/tron/model/builders'
import { utils } from 'tronweb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assembleSignedTransaction, MIN_TIME_LEFT_MS } from '../verify'
import { mockNode, newAccount, RECIPIENT } from './fixtures'

const me = newAccount()
const stranger = newAccount()

async function unsignedUsdt(): Promise<Transaction> {
  return buildUsdtTransfer(me.address, RECIPIENT, 12.5, {
    feeLimitSun: EXTERNAL_FEE_LIMIT_SUN,
    expirationMs: EXTERNAL_EXPIRATION_MS,
    local: true,
  })
}

function code(fn: () => unknown): string | undefined {
  try {
    fn()
  }
  catch (error) {
    return (error as SignerError).code
  }
  return undefined
}

describe('assembleSignedTransaction', () => {
  beforeEach(() => {
    mockNode()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('accepts an honest signature and returns our tx with it', async () => {
    const tx = await unsignedUsdt()
    const signedByWallet = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    const result = assembleSignedTransaction(tx, signedByWallet, me.address)
    expect(result.txID).toBe(tx.txID)
    expect(result.raw_data_hex).toBe(tx.raw_data_hex)
    expect(result.raw_data).toEqual(tx.raw_data)
    expect(result.signature).toEqual(signedByWallet.signature)
    // Our input is never mutated.
    expect((tx as { signature?: unknown }).signature).toBeUndefined()
  })

  it('accepts the WalletConnect wrappers ({ result }, legacy nested) and a 0x signature', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    expect(assembleSignedTransaction(tx, { result: signed }, me.address).signature).toEqual(signed.signature)
    expect(assembleSignedTransaction(tx, { transaction: { transaction: signed } }, me.address).txID).toBe(tx.txID)
    const prefixed = { signature: [`0x${signed.signature[0]}`] }
    expect(assembleSignedTransaction(tx, prefixed, me.address).signature[0]).toBe(signed.signature[0])
  })

  it('rejects a wallet that reports another txID', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    expect(code(() => assembleSignedTransaction(tx, { ...signed, txID: 'ab'.repeat(32) }, me.address))).toBe('WALLET_ALTERED_TX')
  })

  it('rejects a wallet that changed raw_data_hex', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    expect(code(() => assembleSignedTransaction(tx, { ...signed, raw_data_hex: `${signed.raw_data_hex}00` }, me.address))).toBe('WALLET_ALTERED_TX')
  })

  it('rejects a wallet that changed raw_data (fee limit) even with our txID', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    const altered = structuredClone(signed)
    altered.raw_data.fee_limit = 1_000_000_000
    expect(code(() => assembleSignedTransaction(tx, altered, me.address))).toBe('WALLET_ALTERED_TX')
  })

  it('rejects a wallet that rebuilt and signed a different tx (new expiration)', async () => {
    const tx = await unsignedUsdt()
    const rebuilt = await buildUsdtTransfer(me.address, RECIPIENT, 12.5, { feeLimitSun: EXTERNAL_FEE_LIMIT_SUN, local: true })
    const signed = utils.crypto.signTransaction(me.privateKey, rebuilt)
    expect(code(() => assembleSignedTransaction(tx, signed, me.address))).toBe('WALLET_ALTERED_TX')
  })

  it('rejects a signature-only answer that signed another tx', async () => {
    const tx = await unsignedUsdt()
    const other = await buildTrxTransfer(me.address, RECIPIENT, 1, { local: true })
    const signedOther = utils.crypto.signTransaction(me.privateKey, other)
    expect(code(() => assembleSignedTransaction(tx, { signature: signedOther.signature }, me.address))).toBe('WALLET_WRONG_SIGNER')
  })

  it('rejects a signature from another account', async () => {
    const tx = await unsignedUsdt()
    // signTransaction does not check ownership: a wallet on another account.
    const signed = utils.crypto.signTransaction(stranger.privateKey, structuredClone(tx))
    expect(code(() => assembleSignedTransaction(tx, signed, me.address))).toBe('WALLET_WRONG_SIGNER')
  })

  it('rejects no signature, two signatures and garbage', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    expect(code(() => assembleSignedTransaction(tx, { ...signed, signature: [] }, me.address))).toBe('WALLET_WRONG_SIGNER')
    expect(code(() => assembleSignedTransaction(tx, { ...signed, signature: [signed.signature[0], signed.signature[0]] }, me.address))).toBe('WALLET_WRONG_SIGNER')
    expect(code(() => assembleSignedTransaction(tx, { signature: ['zz'] }, me.address))).toBe('WALLET_WRONG_SIGNER')
    expect(code(() => assembleSignedTransaction(tx, 'ok', me.address))).toBe('WALLET_ERROR')
  })

  it('rejects a tx that expires too soon for the relay', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    const now = tx.raw_data.expiration - MIN_TIME_LEFT_MS + 1
    expect(code(() => assembleSignedTransaction(tx, signed, me.address, { now }))).toBe('WALLET_TX_EXPIRING')
  })

  it('refuses to work on a tx that is not owned by the signer address', async () => {
    const tx = await unsignedUsdt()
    const signed = utils.crypto.signTransaction(me.privateKey, structuredClone(tx))
    expect(() => assembleSignedTransaction(tx, signed, stranger.address)).toThrow(/not owned/)
  })
})
