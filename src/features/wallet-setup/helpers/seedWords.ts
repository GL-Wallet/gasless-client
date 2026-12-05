import { loadTron, tronWebNowSafe } from '@/kernel/tron/lazy'
import { BIP39_ENGLISH } from './bip39-english'

/**
 * BIP-39 English word list and the helpers the import form needs **during render**
 * (typing suggestions, "not a word" hints). The list is static data
 * (`bip39-english.ts`): it used to come from `tronWebNow().utils.ethersUtils`, which
 * both dragged the 223 KB gzipped wallet kernel into this screen and threw while the
 * kernel was still loading. The checksum check (`isValidSeedPhrase`) is the only part
 * that truly needs the kernel, and it is async.
 */

let known: Set<string> | null = null

function list(): readonly string[] {
  return BIP39_ENGLISH
}

function knownWords(): Set<string> {
  known ??= new Set(BIP39_ENGLISH)
  return known
}

export function isSeedWord(word: string): boolean {
  return knownWords().has(word)
}

/** Up to `limit` list words starting with `prefix` (lowercase). Empty for a full unique match. */
export function suggestSeedWords(prefix: string, limit = 4): string[] {
  if (!prefix)
    return []
  const matches = list().filter(w => w.startsWith(prefix)).slice(0, limit + 1)
  if (matches.length === 1 && matches[0] === prefix)
    return []
  return matches.slice(0, limit)
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

function sharedPrefix(a: string, b: string): number {
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n])
    n++
  return n
}

/** The `limit` list words closest in spelling to a mistyped word ("abacuz" → "abuse", "about"…). */
export function closestSeedWords(word: string, limit = 4): string[] {
  return list()
    .map(w => ({ w, d: distance(word, w) - 0.6 * sharedPrefix(word, w) }))
    .sort((x, y) => x.d - y.d)
    .slice(0, limit)
    .map(x => x.w)
}

/**
 * Checksum and word list check, before the import runs. Async because the checksum
 * comes from the wallet kernel, which loads on demand (`kernel/tron/lazy`): the
 * form's submit is async, and a cold kernel here is a prefetch that has not landed
 * yet, not an error.
 */
export async function isValidSeedPhrase(phrase: string): Promise<boolean> {
  try {
    await loadTron()
    return tronWebNowSafe()?.utils.ethersUtils.isValidMnemonic(phrase) ?? false
  }
  catch {
    return false
  }
}

/**
 * Pasted text often comes from a numbered note ("1. word 2. word") or has
 * capitals and line breaks: keep letters only, one space between words.
 */
export function normalizeSeedText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trimStart()
}
