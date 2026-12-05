import { describe, expect, it } from 'vitest'

import { urlJoin } from '../urlJoin'

describe('urlJoin', () => {
  it('never doubles the slash after a base URL with a trailing slash', () => {
    expect(urlJoin('https://api.example/', 'api')).toBe('https://api.example/api')
    expect(urlJoin('https://api.example//', '/api/', 'exchange', 'info')).toBe('https://api.example/api/exchange/info')
  })
  it('keeps a base without a trailing slash as is', () => {
    expect(urlJoin('https://api.example', 'api')).toBe('https://api.example/api')
  })
  it('keeps an empty base origin-relative', () => {
    expect(urlJoin('', 'api')).toBe('/api')
    const base: string | undefined = undefined
    expect(urlJoin(base ?? '', 'api')).toBe('/api')
  })
  it('joins route paths', () => {
    expect(urlJoin('/transaction/result', 'abc')).toBe('/transaction/result/abc')
  })
})
