import type { TransactionItem } from '@/entities/transaction'
import { isSentByWallet } from '@/entities/transaction'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'

export interface FeeRangeLike {
  minFee: number
  maxFee: number
}

/** The exchange bank and the relay fee deposit (the same address on staging/prod). */
export interface ServiceAddresses {
  exchange?: string
  fee?: string
}

/** The relay broadcasts the fee and the USDT transfer together; a slow one still lands within minutes. */
export const FEE_PAIR_WINDOW_MS = 5 * 60_000
/** A payout from the service this close to a TRX leg makes it an exchange, never a fee. */
export const EXCHANGE_PAIR_WINDOW_MS = 30 * 60_000
/** The relay may charge a hair over the advertised range; ordinary transfers do not sit in it. */
const FEE_SLACK_TRX = 0.01

export function isServiceAddress(address: string | undefined, service: ServiceAddresses) {
  return !!address && (address === service.exchange || address === service.fee)
}

function isFeeAmount(amount: number, range: FeeRangeLike) {
  return amount >= range.minFee - FEE_SLACK_TRX && amount <= range.maxFee + FEE_SLACK_TRX
}

/** Outgoing USDT to anyone but the service: the leg a relay fee pays for. */
export function isGaslessSend(tx: TransactionItem, walletAddress: string, service: ServiceAddresses) {
  return tx.token === AVAILABLE_TOKENS.USDT
    && isSentByWallet(tx.from, walletAddress)
    && !isServiceAddress(tx.to, service)
}

/** The service sent the other token back at the same time: this is an exchange. */
function hasExchangePayout(tx: TransactionItem, items: TransactionItem[], service: ServiceAddresses) {
  return items.some(other =>
    other.txid !== tx.txid
    && other.token !== tx.token
    && isServiceAddress(other.from, service)
    && Math.abs(other.timestamp - tx.timestamp) <= EXCHANGE_PAIR_WINDOW_MS,
  )
}

/**
 * Is this row shaped like a relay fee leg at all: a small TRX transfer to the
 * service, in the advertised range, with no token payout next to it (which would
 * make it an exchange).
 */
function isFeeLegCandidate(
  tx: TransactionItem,
  items: TransactionItem[],
  walletAddress: string,
  service: ServiceAddresses,
  range: FeeRangeLike,
) {
  return tx.token === AVAILABLE_TOKENS.TRX
    && isSentByWallet(tx.from, walletAddress)
    && isServiceAddress(tx.to, service)
    && isFeeAmount(tx.amount, range)
    && !hasExchangePayout(tx, items, service)
}

/**
 * Exclusive pairing: one leg pays for ONE send. Each leg goes to the nearest
 * gasless send inside FEE_PAIR_WINDOW_MS; if two sends are equally near, the
 * earlier row keeps it and the other send gets no leg (better no fee than the
 * wrong fee — review 2026-12-05, TxDetail attributed a neighbour's fee).
 */
function pairLegsToSends(
  items: TransactionItem[],
  walletAddress: string,
  service: ServiceAddresses,
  range: FeeRangeLike,
) {
  const sends = items.filter(tx => isGaslessSend(tx, walletAddress, service))
  const legs = items.filter(tx => isFeeLegCandidate(tx, items, walletAddress, service, range))
  /** leg txid -> the send it pays for. */
  const pairs = new Map<string, TransactionItem>()
  const distance = (a: TransactionItem, b: TransactionItem) => Math.abs(a.timestamp - b.timestamp)
  for (const send of sends) {
    for (const leg of legs) {
      if (distance(leg, send) > FEE_PAIR_WINDOW_MS)
        continue
      const holder = pairs.get(leg.txid)
      if (!holder || distance(leg, send) < distance(leg, holder))
        pairs.set(leg.txid, send)
    }
  }
  return { pairs, sends, legs }
}

/**
 * Txids of relay fee legs: a small TRX transfer to the service that accompanies an
 * outgoing USDT transfer. Address alone cannot tell them apart from an exchange
 * (the deposit address is the bank on staging/prod), the amount range and the
 * paired USDT send can; a real exchange always brings the other token back.
 */
export function feeLegIds(
  items: TransactionItem[],
  walletAddress: string,
  service: ServiceAddresses,
  range: FeeRangeLike,
) {
  return new Set(pairLegsToSends(items, walletAddress, service, range).pairs.keys())
}

/**
 * The fee leg that paid for this USDT send. Exclusive: a leg claimed by a nearer
 * send is not reused, so a second transfer never shows its neighbour's fee.
 */
export function findFeeLeg(
  tx: TransactionItem,
  candidates: TransactionItem[],
  walletAddress: string,
  service: ServiceAddresses,
  range: FeeRangeLike,
) {
  if (!isGaslessSend(tx, walletAddress, service))
    return undefined
  // The pairer needs the send in the pool even when the caller passed only legs.
  const pool = candidates.some(c => c.txid === tx.txid) ? candidates : [tx, ...candidates]
  const { pairs } = pairLegsToSends(pool, walletAddress, service, range)
  let best: TransactionItem | undefined
  for (const [legId, send] of pairs) {
    if (send.txid !== tx.txid)
      continue
    const leg = pool.find(c => c.txid === legId)
    if (leg && (!best || Math.abs(leg.timestamp - tx.timestamp) < Math.abs(best.timestamp - tx.timestamp)))
      best = leg
  }
  return best
}

/**
 * UX decision (forensic #4): the relay fee leg STAYS in Recent activity and Activity,
 * as its own row labelled "Network fee" (one row per transfer, no duplicated totals).
 * Hiding it would make the balance change unexplainable; the row is marked here,
 * once, from the pairing above, so `classifyTx` can never call it an exchange.
 *
 * `pool` is what the pairing may look at (a TRX page alone cannot see its USDT send);
 * only the rows of `items` come back. Only the fee rows are copied, so every other
 * row keeps its identity (memoised rows).
 */
export function markFeeLegs(
  items: TransactionItem[],
  walletAddress: string,
  service: ServiceAddresses,
  range: FeeRangeLike,
  pool: TransactionItem[] = items,
): TransactionItem[] {
  const ids = feeLegIds(pool, walletAddress, service, range)
  return ids.size === 0 ? items : items.map(tx => (ids.has(tx.txid) ? { ...tx, feeLeg: true } : tx))
}
