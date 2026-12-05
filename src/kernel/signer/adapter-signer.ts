import type { ExternalSignerKind, SignBatchItem, SignBatchOptions, SignedTransaction, Signer, SignOptions, Transaction } from './types'
import { tronWebNow } from '@/kernel/tron/lazy'
import { signSequentially } from './batch'
import { SignerError, toSignerError } from './errors'
import { assembleSignedTransaction } from './verify'

/**
 * The part of a @tronweb3 wallet adapter the signer uses. Kept minimal so
 * tests can pass a fake.
 */
export interface WalletAdapterLike {
  readonly address: string | null
  signTransaction: (tx: Transaction) => Promise<unknown>
  signMessage?: (message: string) => Promise<string>
}

/**
 * How long we wait for the user to approve one prompt. Over WalletConnect on
 * a phone this includes switching apps, so it is generous; the tx itself
 * stays valid for ~15 min (EXTERNAL_EXPIRATION_MS).
 */
export const SIGN_TIMEOUT_MS = 5 * 60 * 1000

function race<T>(work: Promise<T>, timeoutMs: number, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new SignerError('WALLET_CANCELLED', 'Cancelled'))
      return
    }
    const timer = setTimeout(() => reject(new SignerError('WALLET_TIMEOUT', 'The wallet did not answer in time')), timeoutMs)
    const onAbort = () => reject(new SignerError('WALLET_CANCELLED', 'Cancelled'))
    signal?.addEventListener('abort', onAbort, { once: true })
    work.then(resolve, reject).finally(() => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    })
  })
}

export interface AdapterSignerOptions {
  timeoutMs?: number
  /** Clock for the expiration check (tests). */
  now?: () => number
}

/**
 * Signer backed by an external wallet. Never asks the wallet to broadcast:
 * only `signTransaction` is used. Every answer goes through
 * assembleSignedTransaction (tamper, signer and expiration checks).
 */
export function createAdapterSigner(
  kind: ExternalSignerKind,
  address: string,
  adapter: WalletAdapterLike,
  options: AdapterSignerOptions = {},
): Signer {
  const timeoutMs = options.timeoutMs ?? SIGN_TIMEOUT_MS
  const now = options.now ?? Date.now

  const assertSameAccount = () => {
    if (adapter.address !== address) {
      throw new SignerError(
        'WALLET_NOT_CONNECTED',
        adapter.address
          ? 'The wallet switched to another account'
          : 'The wallet is not connected',
      )
    }
  }

  const signTransaction = async (tx: Transaction, signOptions: SignOptions = {}): Promise<SignedTransaction> => {
    assertSameAccount()
    let answer: unknown
    try {
      // A copy: some wallets (TronLink's trx.sign) add the signature in place.
      answer = await race(adapter.signTransaction(structuredClone(tx)), timeoutMs, signOptions.signal)
    }
    catch (error) {
      throw toSignerError(error)
    }
    return assembleSignedTransaction(tx, answer, address, { now: now() })
  }

  return {
    address,
    kind,
    external: true,
    signTransaction,

    signTransactions(items: SignBatchItem[], batchOptions?: SignBatchOptions) {
      return signSequentially(signTransaction, items, batchOptions)
    },

    async signMessage(message: string, signOptions: SignOptions = {}): Promise<string> {
      assertSameAccount()
      if (!adapter.signMessage)
        throw new SignerError('WALLET_UNSUPPORTED', 'This wallet cannot sign messages')
      let signature: string
      try {
        signature = await race(adapter.signMessage(message), timeoutMs, signOptions.signal)
      }
      catch (error) {
        throw toSignerError(error)
      }
      let recovered: string
      try {
        recovered = tronWebNow().Trx.verifyMessageV2(message, signature)
      }
      catch (error) {
        throw new SignerError('WALLET_WRONG_SIGNER', 'Invalid message signature', error)
      }
      if (recovered !== address)
        throw new SignerError('WALLET_WRONG_SIGNER', 'The message was signed by another account')
      return signature
    },
  }
}
