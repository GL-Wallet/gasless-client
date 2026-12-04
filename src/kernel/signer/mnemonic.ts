import type { SignedTransaction, Signer, Transaction } from './types'
import { createReadOnlyTronWeb } from '@/kernel/tron/model/builders'
import { TronWeb } from 'tronweb'

/**
 * The in-app wallet. Signs locally with the key decrypted from the mnemonic,
 * exactly as the old createAndSign* helpers did (`tronWeb.trx.sign`, which
 * also checks that the key owns the tx). The key stays in this closure.
 */
export function createMnemonicSigner(privateKey: string): Signer {
  const address = TronWeb.address.fromPrivateKey(privateKey)
  if (!address)
    throw new Error('Invalid private key')
  const tronWeb = createReadOnlyTronWeb()

  return {
    address,
    kind: 'mnemonic',
    external: false,
    async signTransaction(tx: Transaction): Promise<SignedTransaction> {
      return await tronWeb.trx.sign(tx, privateKey) as SignedTransaction
    },
    async signMessage(message: string): Promise<string> {
      return tronWeb.trx.signMessageV2(message, privateKey)
    },
  }
}
