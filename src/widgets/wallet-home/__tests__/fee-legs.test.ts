import type { TransactionItem } from '@/entities/transaction'
import { describe, expect, it } from 'vitest'
import { EXCHANGE_PAIR_WINDOW_MS, FEE_PAIR_WINDOW_MS, feeLegIds, findFeeLeg, markFeeLegs } from '../fee-legs'
import { classifyTx } from '../model'

const WALLET = 'TWallet000000000000000000000000000'
const FEE_DEPOSIT = 'TFeeDeposit00000000000000000000000'
const BANK = 'TBank000000000000000000000000000000'
const FRIEND = 'TFriend0000000000000000000000000000'

/** The advertised relay fee range (GET /fees/range, asset TRX). */
const RANGE = { minFee: 3.5, maxFee: 7 }
/** Prod/staging: the fee deposit IS the exchange bank. */
const SERVICE = { exchange: BANK, fee: FEE_DEPOSIT }

const MIN = 60_000
const T0 = Date.UTC(2026, 11, 5, 10, 0)

function tx(partial: Partial<TransactionItem> & Pick<TransactionItem, 'txid'>): TransactionItem {
  return { token: 'USDT' as TransactionItem['token'], amount: 25, from: WALLET, to: FRIEND, timestamp: T0, ...partial }
}

/** The gasless USDT send a relay fee pays for. */
const send = tx({ txid: 'send', amount: 25, from: WALLET, to: FRIEND })
/** Its fee leg: 3.84 TRX to the service, broadcast with it. */
const feeLeg = tx({ txid: 'fee', token: 'TRX' as TransactionItem['token'], amount: 3.84, from: WALLET, to: FEE_DEPOSIT, timestamp: T0 + 4000 })

describe('relay fee legs', () => {
  it('pairs the small TRX transfer to the service with the send it pays for', () => {
    expect([...feeLegIds([send, feeLeg], WALLET, SERVICE, RANGE)]).toEqual(['fee'])
    expect(findFeeLeg(send, [send, feeLeg], WALLET, SERVICE, RANGE)?.txid).toBe('fee')
  })

  it('pairs by txid and window: a leg outside FEE_PAIR_WINDOW_MS is another transfer', () => {
    const late = { ...feeLeg, timestamp: send.timestamp + FEE_PAIR_WINDOW_MS + MIN }
    expect(feeLegIds([send, late], WALLET, SERVICE, RANGE).size).toBe(0)
    expect(findFeeLeg(send, [send, late], WALLET, SERVICE, RANGE)).toBeUndefined()
    // Inside the window, the nearest leg wins.
    const near = { ...feeLeg, txid: 'near', timestamp: send.timestamp + MIN }
    const far = { ...feeLeg, txid: 'far', timestamp: send.timestamp + 4 * MIN }
    expect(findFeeLeg(send, [send, far, near], WALLET, SERVICE, RANGE)?.txid).toBe('near')
    expect([...feeLegIds([send, near, far], WALLET, SERVICE, RANGE)].sort()).toEqual(['far', 'near'])
  })

  it('a USDT leg with a service payout is an exchange, not a fee', () => {
    // The service paid USDT back next to the TRX leg: this is a swap, not a fee.
    const payout = tx({ txid: 'payout', token: 'USDT' as TransactionItem['token'], amount: 25, from: BANK, to: WALLET, timestamp: T0 + MIN })
    expect(feeLegIds([send, payout, feeLeg], WALLET, SERVICE, RANGE).size).toBe(0)
    // Outside EXCHANGE_PAIR_WINDOW_MS the payout no longer explains the leg.
    const stale = { ...payout, timestamp: T0 + EXCHANGE_PAIR_WINDOW_MS + MIN }
    expect([...feeLegIds([send, stale, feeLeg], WALLET, SERVICE, RANGE)]).toEqual(['fee'])
  })

  it('an amount outside the advertised range is not a fee', () => {
    const dust = { ...feeLeg, txid: 'dust', amount: 0.5 }
    const huge = { ...feeLeg, txid: 'huge', amount: 40 }
    expect(feeLegIds([send, dust, huge], WALLET, SERVICE, RANGE).size).toBe(0)
    // A hair over the range is still the relay fee (FEE_SLACK_TRX).
    const over = { ...feeLeg, txid: 'over', amount: RANGE.maxFee + 0.005 }
    expect([...feeLegIds([send, over], WALLET, SERVICE, RANGE)]).toEqual(['over'])
  })

  it('degrades safely without the service addresses', () => {
    // No /config/address and no /fees/deposit-address yet: nothing is a fee leg,
    // and nothing crashes (the list renders unmarked until they land).
    expect(feeLegIds([send, feeLeg], WALLET, {}, RANGE).size).toBe(0)
    expect(findFeeLeg(send, [send, feeLeg], WALLET, {}, RANGE)).toBeUndefined()
    expect(feeLegIds([send, feeLeg], WALLET, { fee: FEE_DEPOSIT }, RANGE).size).toBe(1)
    // An unknown fee address falls back to the bank (model.ts serviceAddresses).
    expect(feeLegIds([send, feeLeg], WALLET, { exchange: FEE_DEPOSIT, fee: FEE_DEPOSIT }, RANGE).size).toBe(1)
  })

  it('marks only the fee row, and classifyTx then never calls it an exchange', () => {
    const marked = markFeeLegs([send, feeLeg], WALLET, SERVICE, RANGE)
    expect(marked[0]).toBe(send) // untouched row keeps its identity
    expect(marked[1].feeLeg).toBe(true)
    // Bug #4: the deposit address IS the bank on prod, but the leg is a fee, not a swap.
    const prod = { exchange: FEE_DEPOSIT, fee: FEE_DEPOSIT }
    const markedProd = markFeeLegs([send, feeLeg], WALLET, prod, RANGE)
    expect(classifyTx(markedProd[1], WALLET, FEE_DEPOSIT)).toMatchObject({ sent: true, isExchange: false, isFeeLeg: true })
    // Unmarked (an older page, before the pairing answered) still reads as an exchange.
    expect(classifyTx(feeLeg, WALLET, FEE_DEPOSIT).isExchange).toBe(true)
  })

  it('one leg pays one send: a later send never borrows its neighbour\'s fee', () => {
    // Review 2026-12-05 (blocker): send2 has no receipt fee yet; the old "nearest
    // leg within 5 min" rule handed it send1's leg and TxDetail showed a fee that
    // belonged to another transfer.
    const send2 = tx({ txid: 'send2', timestamp: T0 + 4 * MIN })
    const pool = [send, feeLeg, send2]
    expect(findFeeLeg(send2, pool, WALLET, SERVICE, RANGE)).toBeUndefined()
    expect(findFeeLeg(send, pool, WALLET, SERVICE, RANGE)?.txid).toBe('fee')
    expect([...feeLegIds(pool, WALLET, SERVICE, RANGE)]).toEqual(['fee'])
  })

  it('two sends with two legs: each send gets its own leg', () => {
    const send2 = tx({ txid: 'send2', timestamp: T0 + 4 * MIN })
    const fee2 = tx({ txid: 'fee2', token: 'TRX' as TransactionItem['token'], amount: 3.9, from: WALLET, to: FEE_DEPOSIT, timestamp: T0 + 4 * MIN + 4000 })
    const pool = [send, feeLeg, send2, fee2]
    expect(findFeeLeg(send, pool, WALLET, SERVICE, RANGE)?.txid).toBe('fee')
    expect(findFeeLeg(send2, pool, WALLET, SERVICE, RANGE)?.txid).toBe('fee2')
    expect([...feeLegIds(pool, WALLET, SERVICE, RANGE)].sort()).toEqual(['fee', 'fee2'])
    // Marking is idempotent and keeps every other row's identity.
    const marked = markFeeLegs(pool, WALLET, SERVICE, RANGE)
    expect(marked.filter(r => r.feeLeg).map(r => r.txid).sort()).toEqual(['fee', 'fee2'])
    expect(marked[0]).toBe(send)
  })
})
