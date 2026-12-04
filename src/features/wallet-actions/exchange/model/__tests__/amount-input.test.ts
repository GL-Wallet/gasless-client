import { describe, expect, it } from 'vitest'
import { exchangeKey, exchangeKeyboard, exchangePaste } from '../amount-input'

function typeKeys(text: string) {
  let value = ''
  for (const key of text) {
    const result = exchangeKeyboard(value, { key }, 'USDT')
    if (result && !result.rejected)
      value = result.value
  }
  return value
}

describe('exchange amount input', () => {
  it('ignores letters typed on a keyboard', () => {
    expect(typeKeys('gfffff')).toBe('')
    expect(typeKeys('1g2f.5x')).toBe('12.5')
    expect(exchangeKeyboard('12', { key: 'g' }, 'USDT')).toBeNull()
  })

  it('takes one decimal separator, "," or "."', () => {
    expect(typeKeys('1,5.3')).toBe('1.53')
  })

  it('caps the decimals of the token', () => {
    expect(typeKeys('0.1234567')).toBe('0.123456')
    expect(exchangeKey('0.123456', '7', 'TRX').rejected).toBe(true)
  })

  it('reads pasted amounts and refuses text', () => {
    expect(exchangePaste('1 234,5', 'USDT')).toBe('1234.5')
    expect(exchangePaste('gfffff', 'USDT')).toBeNull()
    expect(exchangePaste('1.1234567', 'USDT')).toBeNull()
    expect(exchangePaste('0', 'USDT')).toBeNull()
  })
})
