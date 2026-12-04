import { describe, expect, it } from 'vitest'
import { pasteCandidate } from '../recipient'
import { feeSavingUsd, isNewUsdtRecipient, usualUsdtFeeTrx } from '../send-summary'

const VALID = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'

describe('smart paste', () => {
  it('offers a checksum-valid address that is not ours', () => {
    expect(pasteCandidate(`  ${VALID}\n`)).toBe(VALID)
    expect(pasteCandidate(VALID, VALID)).toBeNull()
  })
  it('ignores a bad checksum, other text and an empty clipboard', () => {
    expect(pasteCandidate(`${VALID.slice(0, -1)}u`)).toBeNull()
    expect(pasteCandidate('hello')).toBeNull()
    expect(pasteCandidate(null)).toBeNull()
  })
})

describe('you saved', () => {
  const range = { networkMinFee: 6.8, networkMaxFee: 13.3 }
  it('compares with the network fee for the same kind of recipient', () => {
    expect(usualUsdtFeeTrx(range, false)).toBe(6.8)
    expect(usualUsdtFeeTrx(range, true)).toBe(13.3)
    // Active: 6.8 - 3.2 = 3.6 TRX at $0.2755 = $0.99
    expect(feeSavingUsd(3.2, 0.2755, usualUsdtFeeTrx(range, false))).toBe(0.99)
    // New: 13.3 - 6.2 = 7.1 TRX at $0.2755 = $1.96
    expect(feeSavingUsd(6.2, 0.2755, usualUsdtFeeTrx(range, true))).toBe(1.96)
  })
  it('reads the recipient type from the relay fee', () => {
    expect(isNewUsdtRecipient(2.85, 2.85)).toBe(false)
    expect(isNewUsdtRecipient(5.7, 2.85)).toBe(true)
    expect(isNewUsdtRecipient(undefined, 2.85)).toBe(false)
    expect(isNewUsdtRecipient(5.7, undefined)).toBe(false)
  })
  it('claims nothing without a network fee, at or under ours, or without a price', () => {
    expect(usualUsdtFeeTrx(undefined, false)).toBeUndefined()
    expect(usualUsdtFeeTrx({}, true)).toBeUndefined()
    expect(feeSavingUsd(3.2, 0.27, undefined)).toBeUndefined()
    expect(feeSavingUsd(3.2, 0.27, 3.2)).toBeUndefined()
    expect(feeSavingUsd(undefined, 0.27, 6.8)).toBeUndefined()
    expect(feeSavingUsd(3, undefined, 6.8)).toBeUndefined()
  })
})
