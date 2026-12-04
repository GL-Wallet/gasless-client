import type { TransactionItem } from '@/entities/transaction'
import { describe, expect, it } from 'vitest'
import { fuelTransfers, monthSavingsTrx } from '../blocks'

const ME = 'TMe111111111111111111111111111111'
const tx = (p: Partial<TransactionItem>) => ({ txid: 'x', token: 'USDT', amount: 1, from: ME, to: 'TOther', timestamp: Date.UTC(2026, 11, 3), ...p }) as TransactionItem

describe('home blocks', () => {
  it('counts transfers at the highest fee plus bandwidth', () => {
    expect(fuelTransfers(42.5, { minFee: 2.8 })).toBe(13) // 42.5 / 3.145
    expect(fuelTransfers(3, { minFee: 2.8 })).toBe(0)
    expect(fuelTransfers(0, { minFee: 2.8 })).toBe(0)
  })

  it('saves (avg network fee − avg Gasless fee) per USDT transfer sent this month', () => {
    const range = { minFee: 2.8, maxFee: 5.6, networkMinFee: 6.5, networkMaxFee: 13.4 }
    const now = new Date(Date.UTC(2026, 11, 4))
    const items = [
      tx({}),
      tx({ token: 'TRX' as TransactionItem['token'] }), // TRX: not a USDT transfer
      tx({ from: 'TOther', to: ME }), // received
      tx({ timestamp: Date.UTC(2026, 10, 20) }), // last month
      tx({ to: 'TExchange' }), // exchange
    ]
    const r = monthSavingsTrx(items, ME, range, now, 'TExchange')!
    expect(r.transfers).toBe(1)
    expect(r.trx).toBeCloseTo(9.95 - 4.2)
    expect(monthSavingsTrx(items, ME, { minFee: 1, maxFee: 2 }, now)).toBeUndefined()
  })
})
