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
  it('compares with the usual fee for the same kind of recipient', () => {
    // 64,285 / 130,285 energy at 100 sun + 0.345 TRX bandwidth.
    expect(usualUsdtFeeTrx(false)).toBe(6.77)
    expect(usualUsdtFeeTrx(true)).toBe(13.37)
    // Active: 6.77 - 3.2 = 3.57 TRX at $0.2755 = $0.98
    expect(feeSavingUsd(3.2, 0.2755)).toBe(0.98)
    // New: 13.37 - 6.2 = 7.17 TRX at $0.2755 = $1.98
    expect(feeSavingUsd(6.2, 0.2755, true)).toBe(1.98)
  })
  it('reads the recipient type from the relay fee', () => {
    expect(isNewUsdtRecipient(2.85, 2.85)).toBe(false)
    expect(isNewUsdtRecipient(5.7, 2.85)).toBe(true)
    expect(isNewUsdtRecipient(undefined, 2.85)).toBe(false)
    expect(isNewUsdtRecipient(5.7, undefined)).toBe(false)
  })
  it('hides when the fee or price is unknown or nothing is saved', () => {
    expect(feeSavingUsd(undefined, 0.27)).toBeUndefined()
    expect(feeSavingUsd(3, undefined)).toBeUndefined()
    expect(feeSavingUsd(7, 0.27)).toBeUndefined()
  })
})
