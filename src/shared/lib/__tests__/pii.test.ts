import { describe, expect, it } from 'vitest'
import { REDACTED, scrubBreadcrumb, scrubSentryEvent, scrubText, scrubValue } from '../pii'

const SEED = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const KEY = 'a'.repeat(64)

describe('scrubText', () => {
  it('removes a 12-word phrase and a 64-hex key', () => {
    const out = scrubText(`Error: bad phrase ${SEED} key ${KEY} end`)
    expect(out).not.toContain('abandon')
    expect(out).not.toContain(KEY)
    expect(out).toContain('end')
  })
  it('removes a capitalised or numbered phrase', () => {
    const words = SEED.split(' ')
    const capital = words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ')
    const numbered = words.map((w, i) => `${i + 1}. ${w}`).join(' ')
    const paren = words.map((w, i) => `${i + 1}) ${w}`).join('\n')
    for (const text of [capital, numbered, paren, SEED.toUpperCase()])
      expect(scrubText(`phrase: ${text} end`).toLowerCase(), text).not.toContain('abandon')
  })
  it('removes hex runs longer than 64 (signatures, raw_data_hex)', () => {
    const signature = 'ab'.repeat(65)
    const raw = `0a02${'f'.repeat(200)}`
    const out = scrubText(`sig ${signature} raw ${raw} end`)
    expect(out).not.toContain(signature)
    expect(out).not.toContain(raw)
    expect(out).toContain('end')
  })
  it('keeps ordinary messages', () => {
    expect(scrubText('Request failed with status code 409')).toBe('Request failed with status code 409')
    expect(scrubText('Not enough balance for this payment and the fee')).toBe('Not enough balance for this payment and the fee')
  })
  it('removes Telegram initData', () => {
    expect(scrubText('tma query_id=AA&user=%7B%22id%22%3A1%7D&auth_date=1&hash=abc')).not.toMatch(/query_id|auth_date|hash=abc/)
    expect(scrubText('https://x/#tgWebAppData=user%3D1&tgWebAppVersion=7')).not.toContain('user%3D1')
  })
})

describe('scrubValue', () => {
  it('drops secret keys deeply and keeps the rest', () => {
    const out = scrubValue({
      code: 'TX_INVALID',
      nested: { mnemonic: SEED, privateKey: KEY, encryptedMnemonic: 'U2Fsd', passcode: '111111', Authorization: 'tma x' },
      body: { signedUsdtTransaction: { txID: 'x' }, signedTrxTransaction: {} },
    })
    expect(out.code).toBe('TX_INVALID')
    expect(out.nested).toEqual({ mnemonic: REDACTED, privateKey: REDACTED, encryptedMnemonic: REDACTED, passcode: REDACTED, Authorization: REDACTED })
    expect(out.body).toEqual({ signedUsdtTransaction: REDACTED, signedTrxTransaction: REDACTED })
  })
  it('survives cycles', () => {
    const a: Record<string, unknown> = { x: 1 }
    a.self = a
    expect(scrubValue(a).self).toBe(REDACTED)
  })
})

describe('sentry hooks', () => {
  it('scrubs an event', () => {
    const event = scrubSentryEvent({
      message: `phrase ${SEED}`,
      exception: { values: [{ value: `key ${KEY}` }] },
      request: { url: 'https://app/x?tgWebAppData=abc', headers: { Authorization: 'tma q', Accept: 'json' }, data: '{"s":1}', cookies: {} },
      user: { ip_address: '1.2.3.4' },
      breadcrumbs: [{ data: { url: 'https://api/transfer/1?x=1', body: '{}' } }],
    })
    expect(JSON.stringify(event)).not.toMatch(/abandon|aaaaaaaa|tgWebAppData|tma q|1\.2\.3\.4|"s":1/)
    expect(event.request?.headers?.Accept).toBe('json')
  })
  it('scrubs a breadcrumb', () => {
    const crumb = scrubBreadcrumb({ message: `console ${SEED}`, data: { url: '/a?b=c', request_body: 'x' } })
    expect(crumb.message).not.toContain('abandon')
    expect(crumb.data).toEqual({ url: '/a' })
  })
  it('scrubs console arguments, including Error messages', () => {
    const crumb = scrubBreadcrumb({ data: { arguments: ['oops', new Error(`invalid mnemonic ${SEED}`), { privateKey: KEY }] } })
    expect(JSON.stringify(crumb)).not.toMatch(/abandon|aaaaaaaa/)
    expect((crumb.data?.arguments as unknown[])[1]).toMatch(/^Error: .*\[redacted\]$/)
  })
})
