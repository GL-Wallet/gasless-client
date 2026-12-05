import { describe, expect, it } from 'vitest'
import { parseFiatAmount, withinFiatLimits } from '../model/helpers'

/**
 * The typed amount as the buy screen reads it. The rule under test: a separator
 * is resolved by *unambiguity*, never by digit count alone — a mark that could be
 * a decimal point and could be a thousands group is refused (NaN), because
 * refusing costs the user one retype and guessing costs them a thousand times the
 * amount they meant.
 */

/** `[input, expected]`: shapes the parser must read exactly. */
const TABLE: [string, number][] = [
  // Unambiguous decimals: one or two digits after the last mark.
  ['500,50', 500.5],
  ['500.55', 500.55],
  [',50', 0.5],
  ['0.50', 0.5],
  ['8.', 8],
  ['.', 0],
  // A lone separator is "0," mid-typing (the keypad writes "0," itself).
  [',', 0],
  // Thousands groups: spaces always, and commas when the grouping holds up.
  ['1 000', 1000],
  ['1,000', 1000],
  ['12,000', 12_000],
  ['10,000', 10_000],
  ['1,500', 1500],
  ['1,000,000', 1_000_000],
  ['1 000 000,99', 1_000_000.99],
  // Both marks present: the decimal tail is what resolves the ambiguity.
  ['1.000,50', 1000.5],
  ['1,000.50', 1000.5],
  ['1.000.500,25', 1_000_500.25],
  // Plain digits.
  ['0', 0],
  ['500', 500],
  ['1234', 1234],
]

/**
 * The regression this file exists for: a separator with exactly three digits
 * after it that is NOT unambiguously a thousands group. "5.500" is 5.5 to a
 * ru/uk user and 5500 to nobody typing a card amount, so it is refused rather
 * than read 1000x too large with the CTA enabled and no warning.
 */
const AMBIGUOUS = [
  // The exact 1000x cases from the defect report.
  '1.005',
  '5.500',
  '9.999',
  '2.500',
  '10.000',
  '1,005',
  // Same shape, same verdict.
  '0.500',
  '0,500',
  '12.000',
  '1.500',
  '1,050',
]

/** Text that has no exact reading at all, however the marks are read. */
const UNREADABLE = [
  '',
  '   ',
  'abc',
  '1,00.50',
  '1234.567',
  '50.123',
  '1.2.3',
  '1,,000',
  '1 000.5.5',
  '-5',
  '1e3',
  '05,500',
]

describe('parseFiatAmount: unambiguous shapes', () => {
  for (const [input, expected] of TABLE) {
    it(`reads ${JSON.stringify(input)} as ${expected}`, () => {
      expect(parseFiatAmount(input)).toBe(expected)
    })
  }
})

describe('parseFiatAmount: a 3-digit tail is refused unless it is a real group', () => {
  for (const input of AMBIGUOUS) {
    it(`refuses ${JSON.stringify(input)} instead of guessing 1000x`, () => {
      expect(parseFiatAmount(input)).toBeNaN()
    })
  }

  it('the exact 1000x cases from the defect report', () => {
    // Before the fix these read as 1005 / 5500 / 9999 / 2500 / 10000.
    expect(parseFiatAmount('1.005')).toBeNaN()
    expect(parseFiatAmount('5.500')).toBeNaN()
    expect(parseFiatAmount('9.999')).toBeNaN()
    expect(parseFiatAmount('2.500')).toBeNaN()
    expect(parseFiatAmount('10.000')).toBeNaN()
    expect(parseFiatAmount('1,005')).toBeNaN()
    // The value the user meant is what the screen then asks them to type.
    expect(parseFiatAmount('5,50')).toBe(5.5)
  })

  it('keeps the grouping that IS unambiguous', () => {
    expect(parseFiatAmount('1,000')).toBe(1000)
    expect(parseFiatAmount('1 000')).toBe(1000)
    expect(parseFiatAmount('12,000')).toBe(12_000)
    expect(parseFiatAmount('1,000,000')).toBe(1_000_000)
  })

  it('a decimal tail of one or two digits after a dotted integer still resolves it', () => {
    expect(parseFiatAmount('1.000,50')).toBe(1000.5)
    expect(parseFiatAmount('1.000,5')).toBe(1000.5)
    expect(parseFiatAmount('1,000.50')).toBe(1000.5)
    // The head can ONLY be the grouped integer here (a fiat amount has two
    // decimals), so the mark inside it is resolved by the decimal tail.
    expect(parseFiatAmount('1.005,5')).toBe(1005.5)
  })
})

describe('parseFiatAmount: unreadable text', () => {
  for (const input of UNREADABLE) {
    it(`refuses ${JSON.stringify(input)}`, () => {
      expect(parseFiatAmount(input)).toBeNaN()
    })
  }
})

describe('parseFiatAmount: what the screen does with the result', () => {
  it('a refused amount is what the inline error is derived from', () => {
    const amount = parseFiatAmount('5.500')
    expect(Number.isFinite(amount)).toBe(false)
    // The page's `invalidAmount` is exactly this test: typed text, no reading.
    expect('5.500'.trim() !== '' && !Number.isFinite(amount)).toBe(true)
  })

  it('a third decimal never becomes a fiat amount', () => {
    // A 3-digit tail is a group question, never a fractional cent: 50.123 is
    // refused, because the provider quotes whole cents.
    expect(parseFiatAmount('50.123')).toBeNaN()
    expect(parseFiatAmount('1234.567')).toBeNaN()
    expect(parseFiatAmount('10.005')).toBeNaN()
  })
})

describe('withinFiatLimits: the one bounds rule, read off min/max', () => {
  it('is inclusive at both ends', () => {
    expect(withinFiatLimits(10, 10, 1000)).toBe(true)
    expect(withinFiatLimits(1000, 10, 1000)).toBe(true)
    expect(withinFiatLimits(9.99, 10, 1000)).toBe(false)
    expect(withinFiatLimits(1000.01, 10, 1000)).toBe(false)
  })

  it('a missing or non-finite limit is no limit', () => {
    expect(withinFiatLimits(500, undefined, undefined)).toBe(true)
    expect(withinFiatLimits(500, null, null)).toBe(true)
    expect(withinFiatLimits(500, Number.NaN, 1000)).toBe(true)
    expect(withinFiatLimits(500, undefined, 100)).toBe(false)
  })
})
