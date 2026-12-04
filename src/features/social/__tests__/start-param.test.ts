import { describe, expect, it } from 'vitest'
import { parseStartParam, referrerIdFromStartParam, START_SCREENS, startActionHandledKey } from '../model/start-param'
import { startScreenPath, startTxPath } from '../model/start-route'

const UUID = '3f2c9a1e-7b4d-4c8e-9f10-2a3b4c5d6e7f'
const TXID = 'a'.repeat(32) + 'B0'.repeat(16)

describe('parseStartParam', () => {
  it.each(START_SCREENS)('screen keyword %s opens that screen', (screen) => {
    expect(parseStartParam(screen)).toEqual({ type: 'open', screen })
  })

  it('keywords are exact: other casing or suffixes are not screens', () => {
    expect(parseStartParam('Send')).toEqual({ type: 'referral', referrerId: 'Send' })
    expect(parseStartParam('send_x')).toEqual({ type: 'referral', referrerId: 'send_x' })
  })

  it('ref_<code> is a referral with the code', () => {
    expect(parseStartParam('ref_abc123')).toEqual({ type: 'referral', referrerId: 'abc123' })
    expect(parseStartParam(`ref_${UUID}`)).toEqual({ type: 'referral', referrerId: UUID })
    expect(parseStartParam(`ref_${'x'.repeat(64)}`)).toEqual({ type: 'referral', referrerId: 'x'.repeat(64) })
  })

  it('malformed ref_ payloads are ignored', () => {
    expect(parseStartParam('ref_')).toBeNull()
    expect(parseStartParam(`ref_${'x'.repeat(65)}`)).toBeNull()
  })

  it('a legacy raw User.id is still a referral', () => {
    expect(parseStartParam(UUID)).toEqual({ type: 'referral', referrerId: UUID })
  })

  it('pay_<id> and claim are unchanged', () => {
    expect(parseStartParam('pay_Ab12Cd34Ef')).toEqual({ type: 'pay', requestId: 'Ab12Cd34Ef' })
    expect(parseStartParam('claim')).toEqual({ type: 'claim' })
    expect(parseStartParam('pay_short')).toBeNull()
    expect(parseStartParam('claim_x')).toBeNull()
  })

  it('tx_<64 hex> is a transaction (txid lowercased)', () => {
    expect(parseStartParam(`tx_${TXID}`)).toEqual({ type: 'tx', txid: TXID.toLowerCase() })
    expect(parseStartParam(`tx_${'a'.repeat(63)}`)).toBeNull()
    expect(parseStartParam(`tx_${'g'.repeat(64)}`)).toBeNull()
  })

  it.each([undefined, null, '', 'a b', 'x'.repeat(513), 'pay_Ab12Cd34Ef!', '../referral'])('invalid input %s is ignored', (raw) => {
    expect(parseStartParam(raw as string | null | undefined)).toBeNull()
  })
})

describe('referrerIdFromStartParam', () => {
  it.each(START_SCREENS)('keyword %s is never a referrer', (screen) => {
    expect(referrerIdFromStartParam(screen)).toBeUndefined()
  })
  it('pay, claim and tx are not referrers', () => {
    expect(referrerIdFromStartParam('pay_Ab12Cd34Ef')).toBeUndefined()
    expect(referrerIdFromStartParam('claim')).toBeUndefined()
    expect(referrerIdFromStartParam(`tx_${TXID}`)).toBeUndefined()
  })
  it('ref_<code> and legacy ids are', () => {
    expect(referrerIdFromStartParam('ref_abc')).toBe('abc')
    expect(referrerIdFromStartParam(UUID)).toBe(UUID)
  })
})

describe('startScreenPath', () => {
  const on = { paymentRequests: true }
  const off = { paymentRequests: false }

  it('maps every screen to the route Home uses', () => {
    expect(startScreenPath('send', on)).toBe('/wallet-transfer')
    expect(startScreenPath('receive', on)).toBe('/receive?source=home&back=%2F')
    expect(startScreenPath('exchange', on)).toBe('/wallet-exchange')
    expect(startScreenPath('rewards', on)).toBe('/referral')
    expect(startScreenPath('activity', on)).toBe('/activity')
    expect(startScreenPath('payroll', on)).toBe('/batch')
    expect(startScreenPath('request', on)).toBe('/request')
    expect(startScreenPath('wallet', on)).toBeNull()
  })

  it('request is a no-op while payment requests are off', () => {
    expect(startScreenPath('request', off)).toBeNull()
    expect(startScreenPath('send', off)).toBe('/wallet-transfer')
  })

  it('tx links open Activity', () => {
    expect(startTxPath(TXID)).toBe('/activity')
  })
})

describe('startActionHandledKey', () => {
  it('the same payload in a new launch is a new action (repeat tap on a bot button)', () => {
    expect(startActionHandledKey('send', '1700000000:AAH1')).not.toBe(startActionHandledKey('send', '1700000060:AAH2'))
    expect(startActionHandledKey('send', '1700000000')).not.toBe(startActionHandledKey('send', '1700000060'))
  })
  it('a reload of the same launch is the same action', () => {
    expect(startActionHandledKey('send', '1700000000:AAH1')).toBe(startActionHandledKey('send', '1700000000:AAH1'))
  })
  it('different payloads in one launch differ', () => {
    expect(startActionHandledKey('send', '1')).not.toBe(startActionHandledKey('receive', '1'))
  })
})
