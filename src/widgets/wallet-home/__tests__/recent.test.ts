import type { TFunction } from 'i18next'
import type { TransactionItem } from '@/entities/transaction'
import { describe, expect, it } from 'vitest'
import { pinPending, relativeTime } from '../recent'

const tx = (txid: string, timestamp: number) => ({ txid, timestamp, token: 'USDT', amount: 1, from: 'a', to: 'b' }) as TransactionItem
const t = ((_k: string, d: string) => d) as unknown as TFunction

describe('home recent activity', () => {
  it('pins pending rows on top, then newest first, at most 3', () => {
    const rows = [
      { tx: tx('new', 500), pending: false },
      { tx: tx('old-pending', 100), pending: true },
      { tx: tx('mid', 300), pending: false },
      { tx: tx('older', 200), pending: false },
    ]
    expect(pinPending(rows).map(r => r.tx.txid)).toEqual(['old-pending', 'new', 'mid'])
  })

  it('formats relative time', () => {
    const now = Date.UTC(2026, 11, 4, 12)
    expect(relativeTime(now - 10_000, now, 'en', t)).toBe('Just now')
    expect(relativeTime(now - 5 * 60_000, now, 'en', t)).toBe('5 min. ago')
    expect(relativeTime(now - 2 * 3_600_000, now, 'en', t)).toBe('2 hr. ago')
  })
})
