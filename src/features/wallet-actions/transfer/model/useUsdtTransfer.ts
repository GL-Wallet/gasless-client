import type { Signer } from '@/kernel/signer'
import type { TransactionID } from '@/kernel/tron/model/types'
import { isAxiosError } from 'axios'

import { useCallback } from 'react'
import { useUser } from '@/entities/user'
import { api } from '@/kernel/api'
import {
  broadcastSigned,
  buildTrxTransfer,
  buildUsdtTransfer,
  DIRECT_FEE_LIMIT_SUN,
  EXTERNAL_EXPIRATION_MS,
  EXTERNAL_FEE_LIMIT_SUN,
  RELAY_EXPIRATION_MS,
  RELAY_FEE_LIMIT_SUN,
  toSun,
  tronService,
} from '@/kernel/tron'
import { AppError, detailString, getErrorInfo, OutcomePendingError } from '@/shared/lib/api-error'
import { assertStillValid, signBatch, signStep } from '../../model/signing'

interface TransferTrc20Props {
  recipientAddress: string
  depositAddress: string
  transferAmount: number
  transactionFee: number
  /** Signs for the active wallet (in-app key or connected wallet). */
  signer: Signer
  optimization: boolean
  /** Signed fee quote from /transfer/info (spec 009 §3), sent back with the transfer. */
  quoteId?: string
}

/** Build options: unchanged for the in-app wallet; longer-lived, locally built for wallets. */
function usdtBuildOptions(signer: Signer, feeLimitSun: number) {
  return signer.external
    ? { feeLimitSun: EXTERNAL_FEE_LIMIT_SUN, expirationMs: EXTERNAL_EXPIRATION_MS, local: true }
    : { feeLimitSun, expirationMs: RELAY_EXPIRATION_MS, local: true }
}

/**
 * Outcome of a USDT transfer attempt.
 *
 * The distinction between `rejected` and `indeterminate` is critical: an
 * `indeterminate` result means the relay request was dispatched but we never
 * got a server response, so the backend MAY already have broadcast the
 * transaction on-chain. Retrying it (e.g. with the standard fee) would
 * double-send and double-debit the user. Only `rejected` is safe to retry.
 */
export type TransferOutcome
  // alreadyBroadcast: 409 ALREADY_BROADCAST, the wallet itself broadcast this
  // tx (no fee taken); txid is that tx, followed on chain like any other.
  = | { status: 'success', txid: TransactionID, alreadyBroadcast?: boolean }
    | { status: 'rejected', error: unknown }
  // txid: the signed USDT tx that may be on-chain, when known (relay path).
    | { status: 'indeterminate', error: unknown, txid?: TransactionID }

/**
 * One USDT transfer attempt. Plain function (the hook below binds the user)
 * so the flow can be tested with fake signers.
 */
export async function executeUsdtTransfer(
  user: { id: string } | null,
  {
    recipientAddress,
    depositAddress,
    transferAmount,
    transactionFee,
    signer,
    optimization,
    quoteId,
  }: TransferTrc20Props,
): Promise<TransferOutcome> {
  // The Telegram user is needed for the in-app wallet (unchanged). A
  // connected wallet may run on the plain web, where there is none: the
  // backend accepts POST /transfer without a user.
  if (!user && !signer.external)
    return { status: 'rejected', error: new Error('User is not loaded') }

  // Becomes true once we dispatch a broadcast (direct on-chain send or the
  // relay POST). Used to decide whether a thrown error might have left a
  // transaction broadcast on the network. Signing never sets it: a refused,
  // altered or timed-out signature means nothing was sent.
  let submitted = false
  // txID of the signed USDT tx sent through the relay, so an indeterminate
  // result can still point the user at the explorer.
  let pendingTxid: TransactionID | undefined
  const controller = new AbortController()

  try {
    const accountEnergy = await tronService.getAccountEnergy(signer.address)

    const requiredEnergy
      = await api.getEnergyRequirementsByAddress(recipientAddress)

    if (accountEnergy >= requiredEnergy - 10 || !optimization) {
      // Direct send: the wallet's own energy/TRX pays. Same tx as
      // `contract.transfer().send()` (TronWeb's default 150 TRX fee limit).
      const tx = await buildUsdtTransfer(
        signer.address,
        recipientAddress,
        transferAmount,
        usdtBuildOptions(signer, DIRECT_FEE_LIMIT_SUN),
      )
      const signed = await signStep(signer, tx, {
        step: 1,
        total: 1,
        purpose: 'payment',
        amount: transferAmount,
        token: 'USDT',
        to: recipientAddress,
      }, controller)
      assertStillValid(signer, [signed])
      submitted = true
      const txid = await broadcastSigned(signed)
      return { status: 'success', txid }
    }

    // Relay: two signatures, then POST /transfer. The wallet only signs;
    // the backend broadcasts both through the relay.
    const usdtTx = await buildUsdtTransfer(
      signer.address,
      recipientAddress,
      transferAmount,
      usdtBuildOptions(signer, RELAY_FEE_LIMIT_SUN),
    )
    const feeTx = await buildTrxTransfer(
      signer.address,
      depositAddress,
      toSun(transactionFee),
      signer.external ? { expirationMs: EXTERNAL_EXPIRATION_MS, local: true } : { expirationMs: RELAY_EXPIRATION_MS, local: true },
    )
    // Same batch call a /v2 adapter will use with the server's unsigned[].
    const [signedUsdtTransaction, signedTrxTransaction] = await signBatch(signer, [
      { tx: usdtTx, request: { step: 1, total: 2, purpose: 'payment', amount: transferAmount, token: 'USDT', to: recipientAddress } },
      { tx: feeTx, request: { step: 2, total: 2, purpose: 'fee', amount: transactionFee, token: 'TRX', to: depositAddress } },
    ], controller)

    pendingTxid = signedUsdtTransaction.txID
    submitted = true
    const payload = { signedTrxTransaction, signedUsdtTransaction, ...(quoteId && { quoteId }) }
    const response = user
      ? await api.transfer(user.id, payload)
      : await api.transferAnonymous(payload)
    // 202 PENDING / OUTCOME_UNKNOWN: being confirmed, never "failed" (spec 009 §3).
    if (response?.status === 'PENDING' || response?.code === 'OUTCOME_UNKNOWN') {
      const txid = response.usdtTxHash || response.txid || pendingTxid
      return { status: 'indeterminate', error: new OutcomePendingError(response.operationId, txid), txid }
    }
    // No txid in the answer: the relay may hold it, so it is unknown, not failed.
    // A code from the locale tables (not a bare Error) so the result screen reads
    // the localised sentence instead of this English diagnostic.
    if (!response?.txid)
      return { status: 'indeterminate', error: new AppError('OUTCOME_UNKNOWN', 'Transfer answer has no txid', 'UNKNOWN'), txid: pendingTxid }
    return { status: 'success', txid: response.txid }
  }
  catch (error) {
    // Logging only. After the relay call was dispatched, a failure is an
    // expected "outcome unknown" path with its own screen, so it is a warning.
    if (submitted)
      console.warn('TRC-20 relay call failed after dispatch, outcome unknown:', error)
    else
      console.error('Error transferring TRC-20 token:', error)

    // Nothing was dispatched yet (passcode / signing / validation failure),
    // so nothing could have been broadcast — safe to surface as rejected.
    if (!submitted)
      return { status: 'rejected', error }

    return classifyDispatchedError(error, pendingTxid)
  }
}

/**
 * A failure after the broadcast / relay POST was dispatched. The transaction
 * MAY be on chain; `rejected` (which allows a retry) needs positive proof
 * that nothing was broadcast.
 *
 * With the backend envelope (spec 009 §3) its verdict decides:
 * - outcome UNKNOWN: indeterminate, txid from details.usdtTxid;
 * - 409 ALREADY_BROADCAST: the wallet already broadcast this very tx (no fee
 *   taken): followed as a sent transfer;
 * - outcome NOT_SENT / FAILED: rejected (nothing moved).
 * Without it (old backend, gateway, timeout, a plain Error from a direct
 * broadcast): 409 and 5xx / no response are indeterminate; other 4xx are
 * refusals before broadcast.
 */
export function classifyDispatchedError(error: unknown, pendingTxid?: TransactionID): TransferOutcome {
  if (error instanceof OutcomePendingError)
    return { status: 'indeterminate', error, txid: error.txid ?? pendingTxid }
  const httpStatus = isAxiosError(error) ? error.response?.status : undefined
  if (httpStatus !== undefined) {
    const info = getErrorInfo(error)
    if (info.code === 'ALREADY_BROADCAST') {
      const txid = detailString(info, 'txid') ?? pendingTxid
      // The wallet's own broadcast already failed on chain: nothing moved.
      const chainResult = detailString(info, 'chainResult')
      if (chainResult && chainResult !== 'SUCCESS')
        return { status: 'rejected', error: new AppError('TX_REVERTED', `Wallet broadcast ended ${chainResult}`, 'FAILED', { txid }) }
      if (txid)
        return { status: 'success', txid, alreadyBroadcast: true }
      return { status: 'indeterminate', error, txid }
    }
    if (info.outcome === 'UNKNOWN')
      return { status: 'indeterminate', error, txid: detailString(info, 'usdtTxid') ?? pendingTxid }
    if (info.outcome === 'NOT_SENT' || info.outcome === 'FAILED')
      return { status: 'rejected', error }
  }

  // 409 Conflict without a verdict = the relay already has this exact transfer
  // in flight or submitted. NOT a failure and must NOT be resent.
  if (httpStatus === 409)
    return { status: 'indeterminate', error, txid: pendingTxid }

  // Everything left is UNPROVEN: a 4xx whose body carried no `outcome` (a proxy
  // page, an unparseable body), any 5xx, a timeout, no response at all. The signed
  // payment and fee transactions were already posted, so "refused before
  // broadcasting" is a claim only the server can make — and it did not make it.
  // Treating a bare 4xx as proof offered "Try again" on a payment that may be on
  // chain (SF-1, docs/product/audit-send-onboarding.md). A real refusal arrives as
  // `outcome: NOT_SENT` and is handled above; so is `FAILED`.
  return { status: 'indeterminate', error, txid: pendingTxid }
}

export function useTrc20Transfer() {
  const user = useUser()

  const transferUsdt = useCallback(
    (props: TransferTrc20Props) => executeUsdtTransfer(user, props),
    [user],
  )

  return {
    transferUsdt,
  }
}
