import { describe, expect, it } from 'vitest'
import { scrubProps, track } from '../index'

describe('scrubProps: an amount never leaves the device', () => {
  it('drops the value whatever the key calls the sum', () => {
    // `^amount$` used to let every other spelling through.
    for (const key of ['amount', 'fiat_amount', 'fromAmount', 'amountText', 'totalAmountUsd', 'AMOUNT']) {
      const out = scrubProps({ [key]: 500, provider: 'guardarian' })
      expect(out, key).toEqual({ provider: 'guardarian' })
    }
  })

  it('keeps the fiat code next to a dropped amount', () => {
    const out = scrubProps({ fiat: 'UAH', fiat_amount: 500 })
    expect(out).toEqual({ fiat: 'UAH' })
  })

  it('still denies addresses, keys, seeds, PINs and initData', () => {
    const out = scrubProps({
      address: 'TXyz',
      to: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7',
      mnemonic: 'abandon abandon',
      privateKey: 'abc',
      passcode: '1234',
      pin: '1234',
      signature: 'x',
      initData: 'query_id=1',
      balance: 12,
      token: 'USDT',
    })
    // `to` keeps its key but loses a value that is shaped like an address.
    expect(out).toEqual({ token: 'USDT' })
  })

  it('keeps the props the buy events declare (fiat, provider, reason)', () => {
    expect(scrubProps({ fiat: 'UAH', provider: 'guardarian', reason: 'network' }))
      .toEqual({ fiat: 'UAH', provider: 'guardarian', reason: 'network' })
  })

  it('is a no-op for undefined', () => {
    expect(scrubProps(undefined)).toBeUndefined()
  })

  it('the buy events are typed without an amount or an address field', () => {
    // Compiles: the declared shape.
    track('buy_started', { fiat: 'UAH', provider: 'guardarian' })
    track('buy_failed', { reason: 'network', provider: 'guardarian' })
    // @ts-expect-error `amount` is not part of BuyEventProps: the type forbids it at the call site.
    track('buy_started', { fiat: 'UAH', provider: 'guardarian', amount: 500 })
    // @ts-expect-error neither is an address.
    track('buy_failed', { reason: 'network', address: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7' })
  })
})
