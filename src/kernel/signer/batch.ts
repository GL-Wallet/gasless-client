import type { SignBatchItem, SignBatchOptions, SignedTransaction, SignOptions, Transaction } from './types'

/**
 * Shared signTransactions: one prompt after the other, all or nothing.
 * Each tx is signed as given; the per-tx checks live in signTransaction.
 */
export async function signSequentially(
  signOne: (tx: Transaction, options: SignOptions) => Promise<SignedTransaction>,
  items: SignBatchItem[],
  options: SignBatchOptions = {},
): Promise<SignedTransaction[]> {
  const signed: SignedTransaction[] = []
  try {
    for (const { tx, request } of items) {
      options.onRequest?.(request)
      signed.push(await signOne(tx, { request, signal: options.signal }))
    }
  }
  finally {
    options.onRequest?.(undefined)
  }
  return signed
}
