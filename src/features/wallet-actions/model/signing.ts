import type { SignedTransaction, Signer, SignerKind, SignRequest, Transaction } from '@/kernel/signer'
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
    return await signer.signTransaction(tx, { request, signal: controller.signal })
  }
  finally {
    useSigningProgress.setState({ request: undefined, controller: undefined })
  }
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
