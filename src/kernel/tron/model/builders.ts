/**
 * Unsigned transaction builders and broadcast.
 *
 * These never see a private key: the result goes to a Signer
 * (src/kernel/signer). Mnemonic wallets build exactly what the old
 * createAndSign* / send* helpers built (same contract call, fee limit and
 * expiration). External wallets get a longer expiration (the user has to
 * switch to the wallet app and approve twice) and a lower fee limit (wallets
 * show it as "max fee"). See openspec/specs/own-wallet/spec.md.
 */
import type { TronWeb as TronWebInstance, Types } from 'tronweb'
import { TRONWEB_TIMEOUT_MS } from '@/shared/lib/net/timeouts'
import { EVENT_SERVER, FULL_NODE, SOLIDITY_NODE, USDT_CONTRACT_ADDRESS } from '../config'
import { TRON_HEADERS } from '../http'
import { tronWebNow } from '../lazy'

export type Transaction = Types.Transaction
export type SignedTransaction = Types.SignedTransaction

/** Fee limit the mnemonic relay path has always used (100 TRX). */
export const RELAY_FEE_LIMIT_SUN = 100_000_000
/**
 * Fee limit for txs signed by an external wallet. The energy is sponsored, so
 * this is only a cap; 40 TRX still covers a transfer to an empty address
 * (~131k energy at 100 sun) if the energy were not delegated.
 */
export const EXTERNAL_FEE_LIMIT_SUN = 40_000_000
/** TronWeb's default fee limit, used by `contract.send()` (direct path). */
export const DIRECT_FEE_LIMIT_SUN = 150_000_000
/**
 * Expiration for txs signed by an external wallet: about 15 min from the
 * reference block (TronWeb's default is 60 s). The backend has no upper bound
 * (TRON allows 24 h); the relay only needs enough time left.
 */
export const EXTERNAL_EXPIRATION_MS = 15 * 60 * 1000
/**
 * In-app wallet txs the backend relays (USDT transfer, its fee tx, the exchange
 * deposit). The backend refuses anything under 2 min left (TX_EXPIRES_SOON), and
 * TronWeb's 60 s default never passed it (owner on staging, 2026-12-04).
 */
export const RELAY_EXPIRATION_MS = 10 * 60 * 1000

/** A TronWeb node provider with an explicit timeout (no call may hang a screen). */
export function tronProvider(host: string) {
  return new (tronWebNow().providers.HttpProvider)(host, TRONWEB_TIMEOUT_MS)
}

export function createReadOnlyTronWeb(address?: string): TronWebInstance {
  const tronWeb = new (tronWebNow().TronWeb)({
    fullNode: tronProvider(FULL_NODE),
    solidityNode: tronProvider(SOLIDITY_NODE),
    eventServer: tronProvider(EVENT_SERVER),
    headers: TRON_HEADERS,
  })
  // Constant calls (balanceOf) need an owner address.
  if (address)
    tronWeb.setAddress(address)
  return tronWeb
}

/** USDT / TRX amount to its 6-decimals integer. Rounds away float artefacts (0.29 * 1e6). */
export function toSun(amount: number): number {
  return Math.round(amount * 1e6)
}

export interface BuildOptions {
  /** Total lifetime from the reference block. Default: TronWeb's 60 s. */
  expirationMs?: number
  feeLimitSun: number
  /**
   * Build locally from the reference block instead of asking the node for
   * the contract call. Used for external wallets: a compromised node cannot
   * alter what the wallet is asked to sign.
   */
  local?: boolean
}

async function withExpiration(tronWeb: TronWebInstance, tx: Transaction, opts: BuildOptions): Promise<Transaction> {
  if (!opts.expirationMs)
    return tx
  const current = tx.raw_data.expiration - tx.raw_data.timestamp
  const extensionSec = Math.floor((opts.expirationMs - current) / 1000)
  if (extensionSec <= 0)
    return tx
  // A node that produces blocks on demand (TRE in `pnpm dev:local`) can leave the reference block
  // minutes old, so `timestamp + expiration` is already in the past and TronWeb rejects the
  // extension outright ("Invalid extension provided"). Anchor the lifetime to now when the block is
  // stale; a live node keeps the reference-block behaviour.
  const expiresAt = Math.max(tx.raw_data.expiration, tx.raw_data.timestamp) + extensionSec * 1000
  if (expiresAt <= Date.now() + 3000) {
    const staleBySec = Math.ceil((Date.now() - tx.raw_data.timestamp) / 1000)
    return await tronWeb.transactionBuilder.extendExpiration(
      tx,
      staleBySec + Math.floor(opts.expirationMs / 1000),
      { txLocal: opts.local },
    ) as Transaction
  }
  return await tronWeb.transactionBuilder.extendExpiration(tx, extensionSec, { txLocal: opts.local }) as Transaction
}

/** Unsigned USDT `transfer(to, amount)` from `from`. */
export async function buildUsdtTransfer(
  from: string,
  to: string,
  amount: number,
  opts: BuildOptions,
): Promise<Transaction> {
  const tronWeb = createReadOnlyTronWeb()
  const { transaction } = await tronWeb.transactionBuilder.triggerSmartContract(
    USDT_CONTRACT_ADDRESS,
    'transfer(address,uint256)',
    { feeLimit: opts.feeLimitSun, callValue: 0, txLocal: opts.local },
    [
      { type: 'address', value: to },
      { type: 'uint256', value: toSun(amount) },
    ],
    tronWeb.address.toHex(from),
  )
  return withExpiration(tronWeb, transaction as Transaction, opts)
}

/** Unsigned TRX transfer. `amountSun` is already in sun. */
export async function buildTrxTransfer(
  from: string,
  to: string,
  amountSun: number,
  opts: Omit<BuildOptions, 'feeLimitSun'> = {},
): Promise<Transaction> {
  const tronWeb = createReadOnlyTronWeb()
  const tx = await tronWeb.transactionBuilder.sendTrx(to, amountSun, from) as unknown as Transaction
  return withExpiration(tronWeb, tx, { ...opts, feeLimitSun: 0 })
}

/** Broadcasts a signed tx through our node and returns its txID. */
export async function broadcastSigned(signed: SignedTransaction): Promise<string> {
  const tronWeb = createReadOnlyTronWeb()
  const result = await tronWeb.trx.sendRawTransaction(signed) as unknown as { result?: boolean, code?: string }
  if (!result.result) {
    const code = result.code ?? 'BROADCAST_FAILED'
    throw new Error(`Broadcast refused: ${code}`)
  }
  return signed.txID
}
