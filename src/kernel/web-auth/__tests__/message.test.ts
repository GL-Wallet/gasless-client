import { describe, expect, it } from 'vitest'
import { buildSignInMessage, checkChallenge, parseSignInMessage } from '../message'

const now = Date.parse('2026-12-04T12:00:00Z')
const fields = {
  domain: 'app.gasless.example',
  address: 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf',
  uri: 'https://app.gasless.example',
  chainId: '0x2b6653dc',
  nonce: 'a1b2c3d4e5f6a7b8c9d0',
  issuedAt: new Date(now).toISOString(),
  expirationTime: new Date(now + 5 * 60_000).toISOString(),
}
const check = { expectedDomain: fields.domain, expectedAddress: fields.address, now }

describe('web sign-in message', () => {
  it('round-trips', () => {
    expect(parseSignInMessage(buildSignInMessage(fields))).toEqual(fields)
    expect(checkChallenge(buildSignInMessage(fields), check)).toBeNull()
  })

  it('refuses another domain (phishing proxy), another address, a weak nonce, a bad expiry', () => {
    expect(checkChallenge(buildSignInMessage({ ...fields, domain: 'gasless-app.evil' }), check)).toMatch(/not app\.gasless/)
    expect(checkChallenge(buildSignInMessage({ ...fields, address: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7' }), check)).toMatch(/another address/)
    expect(checkChallenge(buildSignInMessage({ ...fields, nonce: '123' }), check)).toMatch(/nonce/)
    expect(checkChallenge(buildSignInMessage({ ...fields, uri: 'https://gasless-app.evil' }), check)).toMatch(/URI/)
    expect(checkChallenge(buildSignInMessage({ ...fields, chainId: '0x94a9059e' }), check)).toMatch(/chain/)
    expect(checkChallenge(buildSignInMessage({ ...fields, expirationTime: new Date(now - 1).toISOString() }), check)).toMatch(/expiry/)
    expect(checkChallenge(buildSignInMessage({ ...fields, expirationTime: new Date(now + 3600_000).toISOString() }), check)).toMatch(/expiry/)
  })

  it('refuses anything that is not exactly the template (e.g. a smuggled tx hex)', () => {
    expect(checkChallenge(`${buildSignInMessage(fields)}\nextra`, check)).toMatch(/Malformed/)
    expect(checkChallenge('0a02db0d2208', check)).toMatch(/Malformed/)
  })
})
