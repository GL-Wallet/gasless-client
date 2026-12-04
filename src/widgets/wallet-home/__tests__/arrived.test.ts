import type { TransactionItem } from '@/entities/transaction'
import { describe, expect, it } from 'vitest'
import { findArrival } from '../arrived-model'

const tx = (txid: string, to: string) => ({ txid, timestamp: 1, token: 'USDT', amount: 50, from: 'x', to }) as TransactionItem
const incoming = (t: TransactionItem) => t.to === 'me'

describe('money arrived', () => {
  it('never fires on the first snapshot', () => {
    expect(findArrival(null, [tx('a', 'me')], incoming, new Set())).toBeUndefined()
  })
  it('fires for a new incoming tx only', () => {
    const prev = new Set(['old'])
    expect(findArrival(prev, [tx('out', 'them'), tx('new', 'me'), tx('old', 'me')], incoming, new Set())?.txid).toBe('new')
  })
  it('fires once per tx id', () => {
    expect(findArrival(new Set(), [tx('new', 'me')], incoming, new Set(['new']))).toBeUndefined()
  })
})
