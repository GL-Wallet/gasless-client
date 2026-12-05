import { normalizeTypedAmount } from '@/features/wallet-actions/transfer/model/amount'

/** The fiat most Gasless users buy with. */
export const PREFERRED_FIAT = 'UAH'
/** Last resort when the server offers nothing (and for an older backend). */
export const FALLBACK_FIAT = 'USD'
/**
 * A purchase is fiat money: two decimals, never a fraction of a cent. The
 * provider quotes in whole cents, so a third decimal is not an amount it can
 * charge (the screen must refuse it, not round it).
 */
export const FIAT_DECIMALS = 2

/**
 * Anything that may carry provider fiat codes: the raw `BuyConfig`, the
 * `available` config state, or any other state (which carries none).
 */
export type FiatSource = { fiats?: readonly string[] } | { state: string }

/** A provider fiat code as the server sends it: trimmed, upper case. */
export function normaliseFiat(code: string): string {
  return code.trim().toUpperCase()
}

/** A limit the provider actually stated; anything else is "no limit". */
export function finiteOrUndefined(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function fiatCodes(source: FiatSource | null | undefined): string[] {
  if (!source || !('fiats' in source))
    return []
  return (source.fiats ?? []).map(normaliseFiat).filter(code => code !== '')
}

/**
 * The fiat the buy screen starts on: UAH when the provider takes it, else the
 * first one it offers, else USD. Accepts the config state as it is, so a
 * `loading` / `unavailable` state simply yields USD.
 */
export function defaultFiat(config: FiatSource | null | undefined): string {
  const codes = fiatCodes(config)
  if (codes.includes(PREFERRED_FIAT))
    return PREFERRED_FIAT
  return codes[0] ?? FALLBACK_FIAT
}

/**
 * Space, NBSP, narrow NBSP, thin space: what a phone keyboard groups thousands
 * with. `\s` in JS already covers every Unicode space, so this one class reads
 * the same text a user sees and needs no escape list.
 */
const GROUP_SPACE = /\s/g

/**
 * The integer written in thousands groups ("1,000" / "1.000.500"), or null when
 * the grouping does not hold up (a 4-digit head, a 2-digit group, a leading "0"
 * head). Digit-only text is its own integer.
 */
function ungroupThousands(text: string): string | null {
  if (/^\d+$/.test(text))
    return text
  const grouped = /^(\d{1,3})((?:[.,]\d{3})+)$/.exec(text)
  if (!grouped || grouped[1] === '0')
    return null
  return grouped[1] + grouped[2].replace(/[.,]/g, '')
}

/**
 * Is the last group of a comma-grouped integer a genuine thousands group? "1,000"
 * and "1,500" are; "1,005" and "1,050" are not, because a leading zero is exactly
 * how a fraction is written — 1.005 and 1.05 are the other reading, so the text is
 * ambiguous and refused rather than guessed.
 */
function isGroupAfterComma(group: string): boolean {
  return group === '000' || group[0] !== '0'
}

/**
 * Three digits after the last mark: a thousands group, or an amount this screen
 * refuses. There is no third option — the guess this function never makes is the
 * defect it exists for.
 *
 * A dot before exactly three digits is always refused. It has two readings with a
 * 1000x difference and no local disambiguator: "5.500" / "9.999" / "10.000" read
 * as 5.50 / 9.99 / 10.00 to someone typing a card amount, and as 5500 / 9999 /
 * 10000 to someone grouping thousands with dots; "1234.567" and "123.456" are a
 * third decimal (not a fiat amount) to someone using dots as decimals, the latter
 * indistinguishable from a grouped 123456. A decimal tail of one or two digits is
 * the only thing that resolves a dotted integer ("1.000,50" -> 1000.5), and that
 * case never reaches this function.
 *
 * A comma is a group only when nothing about it is ambiguous: the whole text is a
 * properly grouped integer, the head is 1-3 digits with no leading zero, and the
 * last group is not fraction-shaped ("1,000" is a group, "1,005" is not).
 */
function threeDigitTail(spaced: string, mark: string, tail: string): string | null {
  if (mark !== ',')
    return null
  if (!/^[1-9]\d{0,2}(?:,\d{3})+$/.test(spaced))
    return null
  if (!isGroupAfterComma(tail))
    return null
  return spaced.replace(/,/g, '')
}

/**
 * The typed text as a fiat amount, or NaN when it has no single exact reading.
 *
 * Reading rules, in the order the text is examined:
 * - every kind of space is a thousands group (never a decimal mark), so
 *   "1 000" is 1000 and "1 000 000,99" is 1000000.99;
 * - a mark followed by one or two digits is the decimal mark, and any other
 *   mark in the head groups thousands: "500,50", "500.55", "1.000,50",
 *   "1,000.50", ",50" -> 0.5 ("0," as the keypad writes it), "8." -> 8;
 * - a mark followed by three digits goes through `threeDigitTail`: "1,000" and
 *   "12,000" are groups, "5.500", "9.999", "10.000", "0.500", "1,005" and
 *   "1234.567" are refused (NaN) because refusing is always safe and guessing
 *   is not;
 * - four or more digits after the last mark are neither a decimal nor a group;
 * - a letter anywhere, a 4-digit head or a 2-digit group is unreadable.
 *
 * The caller refuses NaN out loud (an inline message): a mistyped amount must
 * never become a different amount.
 */
export function parseFiatAmount(raw: string): number {
  const spaced = raw.replace(GROUP_SPACE, '').replace(/^[.,]/, '0$&')
  if (spaced === '')
    return Number.NaN
  // Digits and separators only: a letter anywhere makes the whole text unreadable.
  if (!/^\d[\d.,]*$/.test(spaced))
    return Number.NaN
  const last = Math.max(spaced.lastIndexOf('.'), spaced.lastIndexOf(','))
  const canonical = last === -1
    ? normalizeTypedAmount(spaced, FIAT_DECIMALS)
    : withSeparators(spaced, last)
  return canonical ? Number(canonical) : Number.NaN
}

/** The canonical amount for text whose last mark is at `last`, or null. */
function withSeparators(spaced: string, last: number): string | null {
  const mark = spaced[last]
  const head = spaced.slice(0, last)
  const tail = spaced.slice(last + 1)
  // More than three digits after the last mark is neither a decimal nor a group.
  if (tail.length > 3)
    return null
  if (tail.length === 3) {
    const grouped = threeDigitTail(spaced, mark, tail)
    return grouped === null ? null : normalizeTypedAmount(grouped, FIAT_DECIMALS)
  }
  // Zero, one or two digits: that mark is the decimal separator (an empty tail is
  // the separator still being typed), and the marks left in the head group.
  const integer = ungroupThousands(head)
  if (integer === null)
    return null
  return normalizeTypedAmount(tail === '' ? integer : `${integer}.${tail}`, FIAT_DECIMALS)
}

/** At most `FIAT_DECIMALS` decimals, compared in cents so 10.005 is not 10.00. */
function hasFiatPrecision(amount: number): boolean {
  const cents = amount * 100
  return Math.abs(cents - Math.round(cents)) <= 1e-9
}

/**
 * Inside the provider bounds, both inclusive. A limit that is absent or not
 * finite is no limit. This is the one place the bounds are read: `canPay` uses
 * it and so does the screen's "out of range" hint.
 */
export function withinFiatLimits(amount: number, min?: number | null, max?: number | null): boolean {
  const floor = finiteOrUndefined(min)
  const ceiling = finiteOrUndefined(max)
  if (floor !== undefined && amount < floor)
    return false
  if (ceiling !== undefined && amount > ceiling)
    return false
  return true
}

/**
 * The one payability rule for a fiat amount: finite, above zero, no more than
 * `FIAT_DECIMALS` decimals, and inside the provider limits (inclusive) when it
 * states them.
 */
export function isPayableAmount(amount: number, min?: number | null, max?: number | null): boolean {
  if (!Number.isFinite(amount) || amount <= 0 || !hasFiatPrecision(amount))
    return false
  return withinFiatLimits(amount, min, max)
}
