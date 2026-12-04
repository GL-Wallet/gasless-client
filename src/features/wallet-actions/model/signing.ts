import type { SignBatchItem, SignedTransaction, Signer, SignerKind, SignRequest, Transaction } from '@/kernel/signer'
import { SignerError } from '@/kernel/signer'
import { MIN_TIME_LEFT_MS } from '@/kernel/signer/verify'
import { create } from 'zustand'

/**
 * What the in-progress screen shows while an external wallet has a prompt
 * open: "Confirm in your wallet: 1 of 2, the payment of 10 USDT to T…".
 * Mnemonic signing is instant and never sets this.
 */
interface SigningState {
  request?: SignRequest
  kind?: SignerKind
  controller?: AbortController
}

export const useSigningProgress = create<SigningState>(() => ({}))

/** Cancel button on the in-progress screen. Nothing has been sent at this point. */
export function cancelSigning() {
  useSigningProgress.getState().controller?.abort()
}

/**
 * One signature. For the in-app wallet this is exactly `signer.signTransaction`.
 * For an external wallet it shows the prompt explanation, honours Cancel, and
 * the signer itself verifies the answer (tamper / account / expiration).
 */
export async function signStep(
  signer: Signer,
  tx: Transaction,
  request: SignRequest,
  controller: AbortController,
): Promise<SignedTransaction> {
  if (!signer.external)
    return signer.signTransaction(tx)
  useSigningProgress.setState({ request, kind: signer.kind, controller })
  try {
    const signed = await signer.signTransaction(tx, { request, signal: controller.signal })
    assertNotCancelled(controller)
    return signed
  }
  finally {
    useSigningProgress.setState({ request: undefined, controller: undefined })
  }
}

/**
 * Several signatures in one go (the relay payment + fee today; the /v2
 * `unsigned[]` later). External wallets drive the in-progress prompt
 * ("Request 1 of 2") and honour Cancel; the in-app wallet signs silently.
 * Re-checks the time left on every tx before returning.
 */
export async function signBatch(
  signer: Signer,
  items: SignBatchItem[],
  controller: AbortController,
): Promise<SignedTransaction[]> {
  if (!signer.external)
    return signer.signTransactions(items)
  const signed = await signer.signTransactions(items, {
    signal: controller.signal,
    onRequest: request => useSigningProgress.setState(
      request
        ? { request, kind: signer.kind, controller }
        : { request: undefined, controller: undefined },
    ),
  })
  assertNotCancelled(controller)
  assertStillValid(signer, signed)
  return signed
}

/**
 * Cancel can race the wallet's answer: a signature that arrives after the
 * user pressed Cancel (or closed the sheet) is dropped, so nothing is sent.
 */
function assertNotCancelled(controller: AbortController) {
  if (controller.signal.aborted)
    throw new SignerError('WALLET_CANCELLED', 'Cancelled after the wallet answered; nothing sent')
}

/**
 * Re-checks, right before submitting, that every signed tx still has time
 * left: the user may have taken minutes on the second prompt.
 */
export function assertStillValid(signer: Signer, txs: SignedTransaction[], now = Date.now()) {
  if (!signer.external)
    return
  for (const tx of txs) {
    if (tx.raw_data.expiration - now < MIN_TIME_LEFT_MS)
      throw new SignerError('WALLET_TX_EXPIRING', 'A signed transaction expires too soon; sign again')
  }
}
