import { describe, expect, it } from 'vitest'
import { pasteCandidate } from '../recipient'
import { feeSavingUsd, TYPICAL_USDT_TRANSFER_FEE_TRX } from '../send-summary'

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
  it('uses the conservative typical fee', () => {
    expect(TYPICAL_USDT_TRANSFER_FEE_TRX).toBe(13)
    // 13 - 3.2 = 9.8 TRX at $0.2755 = $2.70
    expect(feeSavingUsd(3.2, 0.2755)).toBe(2.7)
  })
  it('hides when the fee or price is unknown or nothing is saved', () => {
    expect(feeSavingUsd(undefined, 0.27)).toBeUndefined()
    expect(feeSavingUsd(3, undefined)).toBeUndefined()
    expect(feeSavingUsd(14, 0.27)).toBeUndefined()
  })
})
