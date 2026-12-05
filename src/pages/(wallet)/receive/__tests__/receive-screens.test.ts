import { describe, expect, it } from 'vitest'
import { EXCHANGE_NETWORK } from '../exchanges'
import { receiveScreen } from '../screen'

describe('receive: each method has its own screen', () => {
  it('no method opens the hub', () => {
    expect(receiveScreen(null, undefined)).toBe('hub')
    expect(receiveScreen('', undefined)).toBe('hub')
  })

  it('exchange opens the step guide, wallet and friend the address', () => {
    expect(receiveScreen('exchange', undefined)).toBe('exchange')
    expect(receiveScreen('wallet', undefined)).toBe('address')
    expect(receiveScreen('friend', undefined)).toBe('address')
  })

  it('buy always opens the Buy USDT screen: availability is a server answer', () => {
    // A provider is configured at runtime (`GET /buy/config`), not in the URL, so the
    // route cannot know. The page itself shows the "coming soon" body when there is
    // no provider, which keeps the entry honest in both cases.
    expect(receiveScreen('buy', undefined)).toBe('buy')
    expect(receiveScreen('buy', '')).toBe('buy')
    expect(receiveScreen('buy', 'https://example.com/buy')).toBe('buy')
  })

  it('an unknown method falls back to the address (never a blank page)', () => {
    expect(receiveScreen('nope', undefined)).toBe('address')
  })
})

describe('exchange network labels', () => {
  it('every tab names TRC20 and TRON, and no other network', () => {
    for (const label of Object.values(EXCHANGE_NETWORK)) {
      expect(label).toMatch(/TRC20/)
      expect(label).toMatch(/TRON/i)
      expect(label).not.toMatch(/\bERC20|BEP20/)
      expect(label.length).toBeLessThanOrEqual(18)
    }
  })

  it('has a generic tab for any other exchange', () => {
    expect(EXCHANGE_NETWORK.other).toBe('TRON (TRC20)')
  })
})
