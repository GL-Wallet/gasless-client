import { Trx } from 'tronweb'

/** TIP-191 message signature (tronWeb.trx.signMessageV2). Local only: no network call. */
export function signMessageV2(message: string, privateKey: string): string {
  return Trx.signMessageV2(message, privateKey)
}
