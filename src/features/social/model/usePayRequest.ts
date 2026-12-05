// Paying an incoming payment request (spec 016): the money logic of the
// checkout, without UI. A connected wallet signs inside the shared
// SigningSheet (review -> progress -> sending -> error), like Send (spec 015);
// the in-app wallet keeps its passcode path.
import type { PaymentRequest } from './api'
import type { SignStep } from '@/features/wallet-actions'
import type { TransactionOutcome } from '@/features/wallet-actions/model/outcome'
import type { TransferOutcome } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import type { TransferInfoResponse } from '@/kernel/api'
import type { Signer } from '@/kernel/signer'
import type { AppErrorInfo } from '@/shared/lib/api-error'
import { useCallback, useState } from 'react'
import { numberToUnits } from '@/features/wallet-actions/transfer/model/amount'
import { isQuoteFresh } from '@/features/wallet-actions/transfer/model/quote'
import { isAuthCancelled } from '@/kernel/auth'
import { isSignerError } from '@/kernel/signer'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { AppError, getErrorInfo } from '@/shared/lib/api-error'
import { isExpired } from './paid-requests'
import { usePayFlowStore } from './pay-request-flow'

/**
 * A request that can be paid: the address is known (the server hides it once
 * the request expired) and `amount` is what will be paid, the requested one
 * or, for an open request (amount null on the server), the payer's own.
 */
export type PricedRequest = PaymentRequest & { amount: number, address: string }

/** What the checkout does after one pay attempt. */
export type PayStep
  /** Already paying this request (double tap, MainButton double fire, remount). */
  = | { kind: 'busy' }
  /** The user cancelled in the wallet: nothing was sent, back to the review. */
    | { kind: 'cancelled' }
  /** The user left the passcode screen with Back: nothing was sent, no message. */
    | { kind: 'authCancelled' }
  /** In-app path: a connected wallet's session ended; go to reconnect. */
    | { kind: 'reconnect' }
  /** Connected wallet: a signing error shown in the SigningSheet (nothing was sent). */
    | { kind: 'signError', error: AppErrorInfo }
    | { kind: 'sent', txid: string }
  /** Failed or unknown: the shared result page. `maybePaid` when it may be on chain. */
    | { kind: 'outcome', outcome: TransactionOutcome, maybePaid: boolean }

export interface PayDeps {
  external: boolean
  obtainSigner: () => Promise<Signer>
  getRequest: (id: string) => Promise<PaymentRequest>
  transferUsdt: (props: {
    recipientAddress: string
    depositAddress: string
    transferAmount: number
    transactionFee: number
    signer: Signer
    optimization: boolean
    quoteId?: string
  }) => Promise<TransferOutcome>
  /** Live /transfer/info, for a fee quote that ran out while the checkout stayed open. */
  getTransferInfo?: (address: string) => Promise<TransferInfoResponse>
  /** Text of the "request changed" refusal (translated by the caller). */
  changedMessage: string
  /** An open request (the server's amount is null): the payer typed `request.amount`. */
  openAmount?: boolean
}

// Module-scoped: survives the unmount/remount of the checkout (passcode
// screen, sheet closing), so one request is never paid twice at once.
const paying = new Set<string>()

/**
 * Taps waiting for the passcode / wallet, by request id. The passcode promise
 * never settles when the user backs out, so this is not a lock: a tap within
 * DOUBLE_TAP_MS of the last one is a double tap; a later one takes over, and
 * the abandoned attempt stops if its signer ever arrives.
 */
const starting = new Map<string, { at: number, token: symbol }>()
const DOUBLE_TAP_MS = 2_000

/** True while a payment of request `id` is running on this device. */
export function isPaying(id: string): boolean {
  return paying.has(id) || usePayFlowStore.getState().flows[id]?.phase === 'paying'
}

function signerStep(error: unknown, external: boolean): PayStep | null {
  if (isAuthCancelled(error))
    return { kind: 'authCancelled' }
  if (!isSignerError(error))
    return null
  if (error.code === 'WALLET_CANCELLED')
    return { kind: 'cancelled' }
  // Connected wallet: every signing error (also a session that ended, which
  // offers Reconnect) is shown in the SigningSheet.
  if (external)
    return { kind: 'signError', error: getErrorInfo(error) }
  if (error.code === 'WALLET_NOT_CONNECTED')
    return { kind: 'reconnect' }
  return null
}

/**
 * One payment of `request` with the fee quote `fee`. Pure of React: the flow
 * store is the only shared state. Never runs twice at once for the same id.
 */
export async function payRequest(request: PricedRequest, fee: TransferInfoResponse, deps: PayDeps): Promise<PayStep> {
  if (isPaying(request.id))
    return { kind: 'busy' }
  const previous = starting.get(request.id)
  if (previous && Date.now() - previous.at < DOUBLE_TAP_MS)
    return { kind: 'busy' }
  const token = Symbol(request.id)
  starting.set(request.id, { at: Date.now(), token })
  const setFlow = (phase: 'idle' | 'paying') => usePayFlowStore.getState().set(request.id, { phase })

  let signer: Signer
  try {
    signer = await deps.obtainSigner()
  }
  catch (error) {
    if (starting.get(request.id)?.token === token)
      starting.delete(request.id)
    const step = signerStep(error, deps.external)
    if (step)
      return step
    return { kind: 'outcome', maybePaid: false, outcome: { kind: 'transfer', status: 'failed', token: AVAILABLE_TOKENS.USDT, error: getErrorInfo(error) } }
  }
  // A newer tap took over while this one waited, or a payment already runs.
  if (starting.get(request.id)?.token !== token || isPaying(request.id))
    return { kind: 'busy' }
  starting.delete(request.id)
  paying.add(request.id)
  try {
    setFlow('paying')
    // Pay exactly what was on screen: refetch and stop if the request changed or expired meanwhile.
    const fresh = await deps.getRequest(request.id).catch(() => null)
    if (!fresh || fresh.amount !== (deps.openAmount ? null : request.amount) || fresh.address !== request.address || isExpired(fresh)) {
      setFlow('idle')
      return { kind: 'outcome', maybePaid: false, outcome: { kind: 'transfer', status: 'failed', token: AVAILABLE_TOKENS.USDT, error: getErrorInfo(new Error(deps.changedMessage)) } }
    }
    // The signed fee quote lives 10 min (spec 009 §3): sign against a live
    // one, and never a higher fee than the one on screen.
    let quote = fee
    if (deps.getTransferInfo && !isQuoteFresh(fee)) {
      const live = await deps.getTransferInfo(request.address).catch((error: unknown) => ({ error }))
      const refusal = 'error' in live
        ? live.error
        : numberToUnits(live.fee) > numberToUnits(fee.fee)
          ? new AppError('FEE_TOO_LOW', 'The relay fee rose before signing', 'NOT_SENT', { requiredFee: live.fee })
          : undefined
      if (refusal || 'error' in live) {
        setFlow('idle')
        return { kind: 'outcome', maybePaid: false, outcome: { kind: 'transfer', status: 'failed', token: AVAILABLE_TOKENS.USDT, error: getErrorInfo(refusal) } }
      }
      quote = live
    }
    const outcome = await deps.transferUsdt({
      recipientAddress: request.address,
      depositAddress: quote.address,
      transferAmount: request.amount,
      transactionFee: quote.fee,
      signer,
      optimization: quote.optimization,
      quoteId: quote.quoteId,
    })
    if (outcome.status === 'success') {
      usePayFlowStore.getState().set(request.id, { phase: 'sent', txid: outcome.txid, at: Date.now(), amount: request.amount })
      return { kind: 'sent', txid: outcome.txid }
    }
    setFlow('idle')
    if (outcome.status === 'rejected') {
      const step = signerStep(outcome.error, deps.external)
      if (step)
        return step
    }
    const unknown = outcome.status === 'indeterminate'
    return {
      kind: 'outcome',
      maybePaid: unknown,
      outcome: {
        kind: 'transfer',
        status: unknown ? 'unknown' : 'failed',
        token: AVAILABLE_TOKENS.USDT,
        txid: unknown ? outcome.txid : undefined,
        error: getErrorInfo(outcome.error),
      },
    }
  }
  catch (error) {
    // Unexpected throw after the attempt started: the result is unknown.
    setFlow('idle')
    return { kind: 'outcome', maybePaid: true, outcome: { kind: 'transfer', status: 'unknown', token: AVAILABLE_TOKENS.USDT, error: getErrorInfo(error) } }
  }
  finally {
    paying.delete(request.id)
  }
}

/** What the connected wallet will sign: payment + relay fee, or one payment when optimisation is off. */
export function payRequestSteps(request: PricedRequest, fee: TransferInfoResponse | undefined): SignStep[] {
  const payment: SignStep = { purpose: 'payment', amount: request.amount, token: 'USDT', to: request.address }
  if (!fee || fee.optimization === false || !fee.fee || !fee.address)
    return [payment]
  return [payment, { purpose: 'fee', amount: fee.fee, token: 'TRX', to: fee.address }]
}

/**
 * Checkout state for a connected wallet: the SigningSheet is open from the
 * Pay tap until the outcome is known; signing errors stay in the sheet.
 */
export function usePayRequestSheet() {
  const [open, setOpen] = useState(false)
  const [signing, setSigning] = useState(false)
  const [error, setError] = useState<AppErrorInfo>()
  const close = useCallback(() => {
    setOpen(false)
    setError(undefined)
  }, [])
  return {
    open,
    signing,
    error,
    openSheet: useCallback(() => {
      setError(undefined)
      setOpen(true)
    }, []),
    close,
    setSigning,
    setError,
    dismissError: useCallback(() => setError(undefined), []),
  }
}
