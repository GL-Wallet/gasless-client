import type { Signer } from '@/kernel/signer'
import type { TransactionID } from '@/kernel/tron/model/types'
import { useUser } from '@/entities/user'

import { api } from '@/kernel/api'
import {
  broadcastSigned,
  buildTrxTransfer,
  buildUsdtTransfer,
  DIRECT_FEE_LIMIT_SUN,
  EXTERNAL_EXPIRATION_MS,
  EXTERNAL_FEE_LIMIT_SUN,
  RELAY_FEE_LIMIT_SUN,
  toSun,
  tronService,
} from '@/kernel/tron'
import { isAxiosError } from 'axios'
import { useCallback } from 'react'
import { assertStillValid, signBatch, signStep } from '../../model/signing'

interface TransferTrc20Props {
  recipientAddress: string
  depositAddress: string
  transferAmount: number
  transactionFee: number
  /** Signs for the active wallet (in-app key or connected wallet). */
  signer: Signer
  optimization: boolean
}

/** Build options: unchanged for the in-app wallet; longer-lived, locally built for wallets. */
function usdtBuildOptions(signer: Signer, feeLimitSun: number) {
  return signer.external
    ? { feeLimitSun: EXTERNAL_FEE_LIMIT_SUN, expirationMs: EXTERNAL_EXPIRATION_MS, local: true }
    : { feeLimitSun }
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
export type TransferOutcome =
  | { status: 'success', txid: TransactionID }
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
      signer.external ? { expirationMs: EXTERNAL_EXPIRATION_MS, local: true } : {},
    )
    // Same batch call a /v2 adapter will use with the server's unsigned[].
    const [signedUsdtTransaction, signedTrxTransaction] = await signBatch(signer, [
      { tx: usdtTx, request: { step: 1, total: 2, purpose: 'payment', amount: transferAmount, token: 'USDT', to: recipientAddress } },
      { tx: feeTx, request: { step: 2, total: 2, purpose: 'fee', amount: transactionFee, token: 'TRX', to: depositAddress } },
    ], controller)

    pendingTxid = signedUsdtTransaction.txID
    submitted = true
    const payload = { signedTrxTransaction, signedUsdtTransaction }
    const { txid } = user
      ? await api.transfer(user.id, payload)
      : await api.transferAnonymous(payload)
    return { status: 'success', txid }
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

    // A broadcast/relay was already dispatched, so the transaction MAY be
    // on-chain. We may only report `rejected` (which lets the caller
    // auto-retry) when we have positive proof it was never broadcast.
    const httpStatus = isAxiosError(error)
      ? error.response?.status
      : undefined

    // 409 Conflict = the relay already has this exact transfer in flight or
    // already submitted on-chain (it dedups on transfer intent, not txID).
    // It is NOT a failure and must NOT be resent: the standard-fee retry
    // broadcasts directly on-chain, bypassing that server-side dedup, so a
    // resend here would double-debit. Report indeterminate — the caller
    // shows "processing" and the user verifies on-chain instead of retrying.
    if (httpStatus === 409)
      return { status: 'indeterminate', error, txid: pendingTxid }

    // Any other 4xx = the server refused a bad request (fee / validation /
    // undecodable tx) BEFORE broadcasting, so nothing is on-chain and it is
    // safe to let the caller retry with the standard fee. Everything else —
    // 5xx (energy failure / on-chain revert / unexpected: outcome UNKNOWN),
    // gateway 502/504, connection timeout / no response, or a post-broadcast
    // error from the direct send (a plain Error, not an AxiosError) — is
    // indeterminate: the transfer may be on-chain, so retrying could
    // double-send and double-debit the user.
    const serverRefusedBeforeBroadcast
          = httpStatus !== undefined && httpStatus >= 400 && httpStatus < 500

    return serverRefusedBeforeBroadcast
      ? { status: 'rejected', error }
      : { status: 'indeterminate', error, txid: pendingTxid }
  }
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
