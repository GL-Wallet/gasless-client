/**
 * Send amounts as text and integer base units (pure, unit-tested in
 * amount.test.ts). The keypad edits a canonical string ("1234.5", dot as the
 * separator); all comparisons with balances and fees run on integer base units
 * (1 USDT = 1 TRX = 1e6 units), so 1.005 USDT never turns into 1.004999.
 */
import type { KeypadKey } from '@/shared/ui/keypad'

/** USDT and TRX both have 6 decimals on TRON. */
export const TOKEN_DECIMALS = 6
const UNIT = 1_000_000
/** 999 999 999.999999 is 9.99e14 base units, inside Number.MAX_SAFE_INTEGER (9.007e15). */
export const MAX_INTEGER_DIGITS = 9

export interface KeyResult {
  value: string
  /** The key was refused (7th decimal, 10th integer digit, a second separator). */
  rejected: boolean
}

/**
 * Applies one keypad key to the canonical amount string.
 * - Leading zeros collapse ("0" then "5" is "5"); a separator first gives "0.".
 * - At most 6 decimals and 9 integer digits; extra keys are rejected, not
 *   silently dropped, so the UI can shake.
 */
export function applyKey(value: string, key: KeypadKey, maxDecimals = TOKEN_DECIMALS): KeyResult {
  if (key === 'backspace') {
    if (!value)
      return { value, rejected: true }
    const next = value.slice(0, -1)
    return { value: next === '0' ? '' : next, rejected: false }
  }
  if (key === 'decimal') {
    if (value.includes('.') || maxDecimals === 0)
      return { value, rejected: true }
    return { value: value ? `${value}.` : '0.', rejected: false }
  }
  const [int, frac] = value.split('.')
  if (frac !== undefined) {
    if (frac.length >= maxDecimals)
      return { value, rejected: true }
    return { value: value + key, rejected: false }
  }
  if (int === '0' || int === '')
    return { value: key === '0' ? '0' : key, rejected: false }
  if (int.length >= MAX_INTEGER_DIGITS)
    return { value, rejected: true }
  return { value: value + key, rejected: false }
}

/**
 * Normalises typed, pasted or scanned text into the canonical form, or null.
 * Accepts "," or "." as the separator and spaces as group separators
 * ("1 234,5" -> "1234.5"). Rejects more than 6 decimals instead of rounding:
 * a payment request for 1.0000001 must not become a different amount.
 */
export function normalizeAmount(raw: string, maxDecimals = TOKEN_DECIMALS): string | null {
  return normalize(raw.trim().replace(/\s/g, '').replace(',', '.'), maxDecimals)
}

/**
 * Strict form for machine-written amounts (links, `tron:` QR codes): only a
 * dot is a decimal point, nothing else is accepted. "1,000" from a link is
 * refused instead of being read as 1.
 */
export function normalizeLinkAmount(raw: string): string | null {
  return normalize(raw.trim(), TOKEN_DECIMALS)
}

function normalize(text: string, maxDecimals: number): string | null {
  if (!/^\d*(?:\.\d*)?$/.test(text) || text === '' || text === '.')
    return null
  let [int, frac = ''] = text.split('.')
  int = int.replace(/^0+(?=\d)/, '') || '0'
  frac = frac.replace(/0+$/, '')
  if (frac.length > maxDecimals || int.length > MAX_INTEGER_DIGITS)
    return null
  return frac ? `${int}.${frac}` : int
}

/** Exact integer base units of a canonical amount string ("1.005" -> 1005000). */
export function toUnits(amount: string): number {
  if (!amount)
    return 0
  const [int, frac = ''] = amount.split('.')
  const fracUnits = Number((frac + '0'.repeat(TOKEN_DECIMALS)).slice(0, TOKEN_DECIMALS))
  return Number(int || '0') * UNIT + fracUnits
}

/**
 * Base units of a balance or fee given as a JS number (balances arrive as
 * raw / 1e6). Rounds to the nearest unit: 0.345 * 1e6 is 344999.99999999994.
 */
export function numberToUnits(value: number): number {
  return Number.isFinite(value) ? Math.round(value * UNIT) : 0
}

/** Canonical string for integer base units (1005000 -> "1.005"). */
export function unitsToAmount(units: number): string {
  const safe = Math.max(0, Math.floor(units))
  const int = Math.floor(safe / UNIT)
  const frac = String(safe % UNIT).padStart(TOKEN_DECIMALS, '0').replace(/0+$/, '')
  return frac ? `${int}.${frac}` : String(int)
}

/**
 * The amount handed to the signer, as before this change: a JS number. The
 * string is canonical and at most 6 decimals, so Number() is the nearest double
 * and Math.round(n * 1e6) in the signer gets the exact units back.
 */
export function toSignerAmount(amount: string): number {
  return Number(amount)
}

/** Shown in the hero: integer part grouped for the locale, typed decimals kept as typed. */
export function formatAmountInput(value: string, locale?: string): string {
  if (!value)
    return '0'
  const [int, frac] = value.split('.')
  const parts = new Intl.NumberFormat(locale).formatToParts(1000.5)
  const group = parts.find(p => p.type === 'group')?.value ?? ','
  const decimal = parts.find(p => p.type === 'decimal')?.value ?? '.'
  const grouped = (int || '0').replace(/\B(?=(\d{3})+(?!\d))/g, group)
  return frac === undefined ? grouped : `${grouped}${decimal}${frac}`
}

/** The decimal separator the keypad shows for this locale ("," for ru/uk). */
export function decimalSeparator(locale?: string): string {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find(p => p.type === 'decimal')?.value ?? '.'
}

/**
 * Largest amount MAX may fill in, in base units. USDT pays its fee in TRX, so
 * MAX is the whole USDT balance. TRX keeps `reserveUnits` back: the bandwidth
 * cost, plus the 1 TRX activation when the recipient is new or unknown (spec 002).
 */
export function maxUnits(token: string, balanceUnits: number, reserveUnits: number): number {
  if (token !== 'TRX')
    return Math.max(0, balanceUnits)
  return Math.max(0, balanceUnits - reserveUnits)
}

/** Why an amount cannot be sent yet, before a recipient is known. */
export type AmountIssue
  = | { kind: 'empty' }
    | { kind: 'insufficient', token: string }
  /** TRX only: the amount leaves less than the network fee in the wallet. */
    | { kind: 'keepTrxForFee', reserveUnits: number, maxUnits: number }
  /** USDT only: TRX balance is below the smallest possible fee. */
    | { kind: 'noTrxForFee', needUnits: number, haveUnits: number }

export interface AmountCheck {
  token: string
  amountUnits: number
  balanceUnits: number
  trxBalanceUnits: number
  /** TRX transfers: TRX kept back for the fee (bandwidth, plus activation for a new address). */
  trxReserveUnits: number
  /** USDT transfers: smallest fee the transfer can cost, in TRX units; undefined while unknown. */
  minUsdtFeeUnits?: number
}

/**
 * The first reason the amount cannot be sent, or null. Order matches the
 * user's fix: type an amount, then have enough of the token, then of TRX.
 */
export function checkAmount(c: AmountCheck): AmountIssue | null {
  if (c.amountUnits <= 0)
    return { kind: 'empty' }
  if (c.amountUnits > c.balanceUnits)
    return { kind: 'insufficient', token: c.token }
  if (c.token === 'TRX' && c.amountUnits + c.trxReserveUnits > c.balanceUnits) {
    return {
      kind: 'keepTrxForFee',
      reserveUnits: c.trxReserveUnits,
      maxUnits: maxUnits('TRX', c.balanceUnits, c.trxReserveUnits),
    }
  }
  if (c.token !== 'TRX' && c.minUsdtFeeUnits !== undefined && c.trxBalanceUnits < c.minUsdtFeeUnits)
    return { kind: 'noTrxForFee', needUnits: c.minUsdtFeeUnits, haveUnits: c.trxBalanceUnits }
  return null
}

/**
 * A text field being typed (social amount fields): the in-progress canonical
 * string, or null to refuse the change. Same rules as the keypad: one "," or
 * "." as the decimal separator, at most 6 decimals and 9 integer digits.
 * Grouped or spaced text ("1,000.5", "1 000,5") is refused rather than guessed.
 * Keeps "0." and trailing zeros while typing; toUnits() reads every result.
 */
export function normalizeTypedAmount(raw: string, maxDecimals = TOKEN_DECIMALS): string | null {
  const text = raw.trim()
  if (text === '')
    return ''
  if (!/^\d*(?:[.,]\d*)?$/.test(text))
    return null
  const [rawInt, frac] = text.replace(',', '.').split('.')
  const int = rawInt.replace(/^0+(?=\d)/, '') || (frac !== undefined || rawInt ? '0' : '')
  if (int.length > MAX_INTEGER_DIGITS || (frac !== undefined && frac.length > maxDecimals))
    return null
  return frac === undefined ? int : `${int}.${frac}`
}

/**
 * Integer base units of an amount that arrived as a JS number (a payment
 * request from the API), or null when it is not a whole number of base units
 * (0.1 + 0.2, 1e-7, NaN, negative, too large). Exact: goes through the
 * number's shortest decimal text, never through amount * 1e6.
 */
export function amountNumberToUnits(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
    return null
  const canonical = normalizeLinkAmount(String(value))
  return canonical === null ? null : toUnits(canonical)
}
