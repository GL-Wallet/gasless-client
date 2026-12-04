import { describe, expect, it } from 'vitest'
import { isChunkLoadError } from '.'

describe('isChunkLoadError', () => {
  it('matches the browsers\' failed dynamic import messages', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/ReceiveEntry-abc.js'))).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true)
  })
  it('ignores ordinary errors', () => {
    expect(isChunkLoadError(new Error('Network Error'))).toBe(false)
    expect(isChunkLoadError(new TypeError('x is undefined'))).toBe(false)
  })
})
