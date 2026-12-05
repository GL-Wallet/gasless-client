/**
 * Tamper detection for transactions signed by an external wallet.
 *
 * The rule: the wallet only contributes a signature. We send it the tx we
 * built; whatever it returns, the tx we submit is OUR unsigned tx plus the
 * returned signature, and only if
 *   1. the wallet did not report a different txID / raw_data_hex / raw_data,
 *   2. our tx is internally consistent (raw_data -> raw_data_hex -> txID),
 *   3. the signature recovers to the connected address (= owner_address),
 *   4. enough time is left before the tx expires for the relay to use it.
 * Any failure throws a SignerError before anything is sent.
 */
import type { SignedTransaction, Transaction } from './types'
import { tronWebNow } from '@/kernel/tron/lazy'
import { SignerError } from './errors'

/**
 * The relay refuses txs that expire too soon ("insufficient time budget").
 * Below this much time left we ask the user to sign again instead of sending.
 */
export const MIN_TIME_LEFT_MS = 2 * 60 * 1000

const SIGNATURE_PATTERN = /^(?:0x)?[0-9a-f]{130}$/i

interface WalletTxShape {
  txID?: unknown
  raw_data_hex?: unknown
  raw_data?: unknown
  signature?: unknown
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Wallets answer in several shapes: the signed tx, `{ result: tx }`
 * (WalletConnect), or the legacy nested `{ transaction: tx }` /
 * `{ transaction: { transaction: tx } }`. Returns the innermost object that
 * carries a signature.
 */
export function unwrapWalletResult(result: unknown): WalletTxShape {
  let current: unknown = result
  for (let depth = 0; depth < 4 && isObject(current); depth++) {
    if ('signature' in current)
      return current as WalletTxShape
    if (isObject(current.result))
      current = current.result
    else if (isObject(current.transaction))
      current = current.transaction
    else
      break
  }
  throw new SignerError('WALLET_ERROR', 'The wallet returned no signature')
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b)
    return true
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object')
    return false
  if (Array.isArray(a) !== Array.isArray(b))
    return false
  if (Array.isArray(a)) {
    const other = b as unknown[]
    return a.length === other.length && a.every((v, i) => deepEqual(v, other[i]))
  }
  const ka = Object.keys(a as object)
  const kb = Object.keys(b as object)
  if (ka.length !== kb.length)
    return false
  return ka.every(k => Object.prototype.hasOwnProperty.call(b, k)
    && deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

function ownerHex(tx: Transaction): string {
  const value = tx.raw_data?.contract?.[0]?.parameter?.value as { owner_address?: string } | undefined
  return (value?.owner_address ?? '').toLowerCase()
}

export interface AssembleOptions {
  /** Clock for the expiration check. */
  now?: number
  minTimeLeftMs?: number
}

/**
 * Builds the tx to submit from our unsigned tx and the wallet's answer, or
 * throws a SignerError. See the file comment for the checks.
 */
export function assembleSignedTransaction(
  unsigned: Transaction,
  walletResult: unknown,
  expectedAddress: string,
  options: AssembleOptions = {},
): SignedTransaction {
  const { now = Date.now(), minTimeLeftMs = MIN_TIME_LEFT_MS } = options

  // Our own tx must be sane and owned by the connected address; anything else is a bug here.
  if ((unsigned as { signature?: unknown }).signature)
    throw new Error('assembleSignedTransaction: the unsigned tx already has a signature')
  if (!tronWebNow().utils.transaction.txCheck(unsigned))
    throw new Error('assembleSignedTransaction: the unsigned tx is inconsistent')
  if (ownerHex(unsigned) !== tronWebNow().TronWeb.address.toHex(expectedAddress).toLowerCase())
    throw new Error('assembleSignedTransaction: the tx is not owned by the signer address')

  const answer = unwrapWalletResult(walletResult)

  if (answer.txID !== undefined && answer.txID !== unsigned.txID)
    throw new SignerError('WALLET_ALTERED_TX', 'The wallet changed the transaction (txID differs)')
  if (answer.raw_data_hex !== undefined && answer.raw_data_hex !== unsigned.raw_data_hex)
    throw new SignerError('WALLET_ALTERED_TX', 'The wallet changed the transaction (raw_data_hex differs)')
  if (answer.raw_data !== undefined && !deepEqual(answer.raw_data, unsigned.raw_data))
    throw new SignerError('WALLET_ALTERED_TX', 'The wallet changed the transaction (raw_data differs)')

  const signatures = answer.signature
  if (!Array.isArray(signatures) || signatures.length !== 1 || typeof signatures[0] !== 'string' || !SIGNATURE_PATTERN.test(signatures[0]))
    throw new SignerError('WALLET_WRONG_SIGNER', 'The wallet returned no valid single signature')

  const signed = {
    ...structuredClone(unsigned),
    signature: [signatures[0].replace(/^0x/i, '')],
  } as SignedTransaction

  let recovered: string
  try {
    recovered = tronWebNow().Trx.ecRecover(signed) as string
  }
  catch (error) {
    throw new SignerError('WALLET_WRONG_SIGNER', 'The signature does not match the transaction', error)
  }
  if (recovered !== expectedAddress)
    throw new SignerError('WALLET_WRONG_SIGNER', `The transaction was signed by another account (${recovered})`)

  if (signed.raw_data.expiration - now < minTimeLeftMs)
    throw new SignerError('WALLET_TX_EXPIRING', 'The transaction expires too soon; sign it again')

  return signed
}
