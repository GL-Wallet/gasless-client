import { describe, expect, it } from 'vitest'
import { closestSeedWords, isSeedWord, isValidSeedPhrase, suggestSeedWords } from '../helpers/seedWords'

/**
 * The import form calls `isSeedWord` / `suggestSeedWords` / `closestSeedWords` **during
 * render**. They used to read the BIP-39 list from `tronWebNow().utils.ethersUtils`,
 * which threw while the lazy wallet kernel was still loading: typing one letter on the
 * import screen hit the error boundary. The list is static data now (`bip39-english.ts`),
 * so these stay pure and synchronous; only the checksum needs the kernel.
 */
describe('seed words', () => {
  it('the word list is available without the wallet kernel', () => {
    expect(isSeedWord('abandon')).toBe(true)
    expect(isSeedWord('zoo')).toBe(true)
    expect(isSeedWord('notaword')).toBe(false)
  })

  it('suggestions come from the list, by prefix', () => {
    expect(suggestSeedWords('aban')).toContain('abandon')
    // A fully typed, unique word needs no suggestion row.
    expect(suggestSeedWords('abandon')).toEqual([])
  })

  it('a mistyped word is matched to the closest list words', () => {
    expect(closestSeedWords('abandonn')).toContain('abandon')
  })

  it('the checksum check is async and rejects a phrase with a bad checksum', async () => {
    // 12 valid words, wrong checksum: the kernel-based check must say no.
    const bad = Array.from({ length: 12 }, () => 'abandon').join(' ')
    await expect(isValidSeedPhrase(bad)).resolves.toBe(false)
    // The canonical all-abandon phrase with the right checksum.
    await expect(isValidSeedPhrase(`${Array.from({ length: 11 }, () => 'abandon').join(' ')} about`)).resolves.toBe(true)
  })
})
