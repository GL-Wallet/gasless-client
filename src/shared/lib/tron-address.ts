import { tronWebNowSafe } from '@/kernel/tron/lazy'

/** Base58 alphabet, `T` prefix, 34 characters: the shape of every TRON address. */
const SHAPE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/

/**
 * A TRON address with a valid checksum.
 *
 * The checksum is TronWeb's (`TronWeb.isAddress`, base58check over sha256d) and it
 * is synchronous, which is why these call sites cannot simply `await loadTron()`:
 * they run in render (send CTA, batch import, request checkout).
 *
 * TronWeb is 223 KB gzipped and deliberately outside the startup graph
 * (`kernel/tron/lazy`), so this returns the shape check while it is still being
 * fetched — the idle prefetch and the post-unlock prefetch make that window a
 * few hundred milliseconds on a cold start, and these screens are reached after
 * unlock. Every path that actually builds a transfer awaits the kernel and then
 * checks the address exactly, so a shape-only pass can never send funds.
 */
export function isTronAddress(value: string): boolean {
  if (!SHAPE.test(value))
    return false
  const tronweb = tronWebNowSafe()
  return tronweb ? tronweb.TronWeb.isAddress(value) : true
}
