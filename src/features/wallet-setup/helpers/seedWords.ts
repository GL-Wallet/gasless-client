import { utils } from 'tronweb'

/**
 * BIP-39 English word list, from the ethers copy tronweb already ships (no new
 * dependency): the same list `tronService.restoreWallet` checks against.
 */
const { wordlists, isValidMnemonic } = utils.ethersUtils

let words: string[] | null = null
let known: Set<string> | null = null

function list(): string[] {
  if (!words) {
    const en = wordlists.en
    words = Array.from({ length: 2048 }, (_, i) => en.getWord(i))
    known = new Set(words)
  }
  return words
}

export function isSeedWord(word: string): boolean {
  list()
  return known!.has(word)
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

/** Checksum and word list check, before the import runs. */
export function isValidSeedPhrase(phrase: string): boolean {
  try {
    return isValidMnemonic(phrase)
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
