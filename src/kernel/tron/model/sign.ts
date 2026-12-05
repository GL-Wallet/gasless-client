import { tronWebNow } from '../lazy'

/** TIP-191 message signature (tronWeb.trx.signMessageV2). Local only: no network call. */
export function signMessageV2(message: string, privateKey: string): string {
  return tronWebNow().Trx.signMessageV2(message, privateKey)
}
