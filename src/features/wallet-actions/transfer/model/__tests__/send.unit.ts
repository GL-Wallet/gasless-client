/**
 * Unit tests: Send amount parsing, keypad editing, MAX reserve, validation and
 * scanned payloads. Run:
 *   npx esbuild src/features/wallet-actions/transfer/model/__tests__/send.unit.ts --bundle --platform=node --log-level=warning | node
 */
import type { AmountCheck } from '../amount'
import {
  applyKey,
  checkAmount,
  formatAmountInput,
  maxUnits,
  normalizeAmount,
  normalizeLinkAmount,
  numberToUnits,
  toSignerAmount,
  toUnits,
  unitsToAmount,
} from '../amount'
import { parseScanPayload, parseUsername, shortAddress } from '../recipient'
import { describe, expect, it, report } from './mini-test'

const type = (keys: string) => [...keys].reduce((v, k) => applyKey(v, k === '.' ? 'decimal' : k === '<' ? 'backspace' : k as '1').value, '')

describe('applyKey', () => {
  it('types digits and one separator', () => expect(type('12.5')).toBe('12.5'))
  it('separator first gives 0.', () => expect(type('.5')).toBe('0.5'))
  it('collapses leading zeros', () => expect(type('0005')).toBe('5'))
  it('keeps 0.0', () => expect(type('0.0')).toBe('0.0'))
  it('refuses a second separator', () => expect(applyKey('1.5', 'decimal')).toEqual({ value: '1.5', rejected: true }))
  it('refuses a 7th decimal', () => expect(applyKey('1.123456', '7')).toEqual({ value: '1.123456', rejected: true }))
  it('allows the 6th decimal', () => expect(applyKey('1.12345', '6').value).toBe('1.123456'))
  it('refuses a 10th integer digit', () => expect(applyKey('123456789', '1').rejected).toBe(true))
  it('backspace removes the last char', () => expect(type('12.5<')).toBe('12.'))
  it('backspace to a lone 0 empties', () => expect(type('0.<<')).toBe(''))
  it('backspace on empty is refused', () => expect(applyKey('', 'backspace').rejected).toBe(true))
})

describe('normalizeAmount', () => {
  it('accepts a comma', () => expect(normalizeAmount('1,5')).toBe('1.5'))
  it('drops group spaces', () => expect(normalizeAmount('1 234,50')).toBe('1234.5'))
  it('drops leading zeros', () => expect(normalizeAmount('007')).toBe('7'))
  it('refuses 7 decimals instead of rounding', () => expect(normalizeAmount('1.0000001')).toBeNull())
  it('refuses text', () => expect(normalizeAmount('12abc')).toBeNull())
  it('refuses negatives', () => expect(normalizeAmount('-1')).toBeNull())
  it('refuses empty', () => expect(normalizeAmount('')).toBeNull())
  it('link amounts: dot only', () => expect(normalizeLinkAmount('12.50')).toBe('12.5'))
  it('link amounts: a comma is refused', () => expect(normalizeLinkAmount('1,000')).toBeNull())
})

describe('units', () => {
  it('1.005 USDT is exactly 1005000 units', () => expect(toUnits('1.005')).toBe(1_005_000))
  it('0.000001 is 1 unit', () => expect(toUnits('0.000001')).toBe(1))
  it('the largest typable amount stays a safe integer', () => expect(Number.isSafeInteger(toUnits('999999999.999999'))).toBe(true))
  it('numberToUnits rounds float noise (0.345)', () => expect(numberToUnits(0.345)).toBe(345_000))
  it('numberToUnits of a chain balance', () => expect(numberToUnits(154_200000 / 1e6)).toBe(154_200_000))
  it('unitsToAmount round-trips', () => expect(unitsToAmount(toUnits('1.005'))).toBe('1.005'))
  it('unitsToAmount drops trailing zeros', () => expect(unitsToAmount(1_500_000)).toBe('1.5'))
  it('signer gets units back exactly with Math.round (1.005)', () => expect(Math.round(toSignerAmount('1.005') * 1e6)).toBe(1_005_000))
  it('signer gets units back for every 6-decimal step near 1', () => {
    for (let u = 1_000_000; u < 1_010_000; u++) {
      const n = toSignerAmount(unitsToAmount(u))
      if (Math.round(n * 1e6) !== u)
        throw new Error(`units ${u} -> ${n}`)
    }
  })
})

describe('formatAmountInput', () => {
  it('groups the integer part (en)', () => expect(formatAmountInput('1234567.5', 'en-US')).toBe('1,234,567.5'))
  it('keeps a trailing separator while typing', () => expect(formatAmountInput('12.', 'en-US')).toBe('12.'))
  it('uses the locale separator (ru)', () => expect(formatAmountInput('1234.5', 'ru').replace(/\s/g, ' ')).toBe('1 234,5'))
  it('empty shows 0', () => expect(formatAmountInput('', 'en-US')).toBe('0'))
})

describe('maxUnits (spec 002 reserve rules)', () => {
  it('USDT max is the whole USDT balance (fee is TRX)', () => expect(maxUnits('USDT', 250_500_000, 1_100_000)).toBe(250_500_000))
  it('TRX max keeps the bandwidth cost', () => expect(maxUnits('TRX', 10_000_000, numberToUnits(0.345))).toBe(9_655_000))
  it('TRX max keeps the 1.1 TRX activation for a new address', () => expect(maxUnits('TRX', 10_000_000, numberToUnits(1.1))).toBe(8_900_000))
  it('TRX max never goes below 0', () => expect(maxUnits('TRX', 500_000, 1_100_000)).toBe(0))
})

describe('checkAmount', () => {
  const base: AmountCheck = { token: 'USDT', amountUnits: 0, balanceUnits: 100_000_000, trxBalanceUnits: 20_000_000, trxReserveUnits: 345_000, minUsdtFeeUnits: 3_345_000 }
  it('empty first', () => expect(checkAmount(base)?.kind).toBe('empty'))
  it('ok inside the balance', () => expect(checkAmount({ ...base, amountUnits: 100_000_000 })).toBeNull())
  it('one unit over is insufficient', () => expect(checkAmount({ ...base, amountUnits: 100_000_001 })?.kind).toBe('insufficient'))
  it('USDT with too little TRX for the fee', () => expect(checkAmount({ ...base, amountUnits: 1, trxBalanceUnits: 3_344_999 })?.kind).toBe('noTrxForFee'))
  it('USDT fee unknown: no TRX check yet', () => expect(checkAmount({ ...base, amountUnits: 1, trxBalanceUnits: 0, minUsdtFeeUnits: undefined })).toBeNull())
  it('TRX keeps the reserve', () => {
    const trx = { ...base, token: 'TRX', balanceUnits: 10_000_000, trxBalanceUnits: 10_000_000, trxReserveUnits: 1_100_000 }
    expect(checkAmount({ ...trx, amountUnits: 8_900_000 })).toBeNull()
    expect(checkAmount({ ...trx, amountUnits: 8_900_001 })).toEqual({ kind: 'keepTrxForFee', reserveUnits: 1_100_000, maxUnits: 8_900_000 })
  })
})

describe('parseScanPayload', () => {
  const A = 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf'
  it('bare address', () => expect(parseScanPayload(` ${A} `)).toEqual({ kind: 'address', address: A }))
  it('tron: URI with amount and token', () => expect(parseScanPayload(`tron:${A}?amount=12.50&token=trx`)).toEqual({ kind: 'address', address: A, amount: '12.5', token: 'TRX' }))
  it('tron: URI amount with a comma is dropped, never read as a decimal (1,000)', () => expect(parseScanPayload(`tron:${A}?amount=1,000`)).toEqual({ kind: 'address', address: A }))
  it('TRON: scheme in caps', () => expect(parseScanPayload(`TRON:${A}`)).toEqual({ kind: 'address', address: A }))
  it('tron: URI with a bad amount drops the amount', () => expect(parseScanPayload(`tron:${A}?amount=1.0000001`)).toEqual({ kind: 'address', address: A }))
  it('t.me pay link', () => expect(parseScanPayload('https://t.me/GaslessBot/app?startapp=pay_Ab12Cd34Ef')).toEqual({ kind: 'payLink', id: 'Ab12Cd34Ef' }))
  it('web pay link', () => expect(parseScanPayload('https://pay.example.com/pay/Ab12Cd34Ef')).toEqual({ kind: 'payLink', id: 'Ab12Cd34Ef' }))
  it('@username', () => expect(parseScanPayload('@Alice_Smith')).toEqual({ kind: 'username', username: 'alice_smith' }))
  it('an address with a bad base58 char is unknown', () => expect(parseScanPayload('TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeB0').kind).toBe('unknown'))
  it('an Ethereum address is unknown', () => expect(parseScanPayload('0x52908400098527886E0F7030069857D2E4169EE7').kind).toBe('unknown'))
})

describe('recipient helpers', () => {
  it('parseUsername lowercases', () => expect(parseUsername('@Bob_12')).toBe('bob_12'))
  it('parseUsername rejects short names', () => expect(parseUsername('@bob')).toBeNull())
  it('shortAddress keeps both ends', () => expect(shortAddress('TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf')).toBe('TXYZ…AeBf'))
})

report()
