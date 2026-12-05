import type { SignBatchItem, SignBatchOptions, SignedTransaction, Signer, Transaction } from './types'
import { tronWebNow } from '@/kernel/tron/lazy'
import { createReadOnlyTronWeb } from '@/kernel/tron/model/builders'
import { signSequentially } from './batch'

/**
 * The in-app wallet. Signs locally with the key decrypted from the mnemonic,
 * exactly as the old createAndSign* helpers did (`tronWeb.trx.sign`, which
 * also checks that the key owns the tx). The key stays in this closure.
 */
export function createMnemonicSigner(privateKey: string): Signer {
  const address = tronWebNow().TronWeb.address.fromPrivateKey(privateKey)
  if (!address)
    throw new Error('Invalid private key')
  const tronWeb = createReadOnlyTronWeb()

  const signTransaction = async (tx: Transaction): Promise<SignedTransaction> =>
    await tronWeb.trx.sign(tx, privateKey) as SignedTransaction

  return {
    address,
    kind: 'mnemonic',
    external: false,
    signTransaction,
    signTransactions(items: SignBatchItem[], options?: SignBatchOptions) {
      return signSequentially(signTransaction, items, options)
    },
    async signMessage(message: string): Promise<string> {
      return tronWeb.trx.signMessageV2(message, privateKey)
    },
  }
}
