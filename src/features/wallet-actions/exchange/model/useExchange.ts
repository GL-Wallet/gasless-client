import toast from 'react-hot-toast'
import { navigate } from 'wouter/use-browser-location'
import { isExternalWallet, isMnemonicWallet, useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { isAuthCancelled } from '@/kernel/auth'

import { isSignerError } from '@/kernel/signer'
import { buildUsdtTransfer, EXTERNAL_EXPIRATION_MS, EXTERNAL_FEE_LIMIT_SUN, RELAY_EXPIRATION_MS, RELAY_FEE_LIMIT_SUN } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { detailString, getErrorInfo } from '@/shared/lib/api-error'
import i18n from '@/shared/lib/i18n'
import { holdClosingConfirmation } from '@/shared/lib/telegram'
import { reportOutcome } from '../../model/outcome'
import { assertStillValid, signStep } from '../../model/signing'
import { useObtainSigner } from '../../model/useSigner'

/**
 * After the signed USDT tx was handed to the server, may the exchange have
 * happened? The backend's verdict decides (spec 009 §3: UNKNOWN, e.g.
 * OUTCOME_UNKNOWN / PAYOUT_UNKNOWN); without one (old backend, timeout,
 * gateway), 5xx / no response / 409 may have.
 */
export function exchangeMayHaveHappened(error: ReturnType<typeof getErrorInfo>): boolean {
  // A refusal of THIS exchange because an earlier one is unresolved: nothing
  // new was sent; its details.usdtTxid is the earlier exchange, not this one.
  if (error.code === 'EXCHANGE_PENDING')
    return false
  if (error.outcome)
    return error.outcome === 'UNKNOWN'
  return error.outcomeUnknown || error.status === 409
}

// Module scoped, not a component ref: the passcode and in-progress screens
// unmount the form, and a back-navigation re-tap must not start a second
// exchange while the first is still being signed or sent. Taken once the
// signer is there: the passcode promise never settles when the user backs
// out, and a guard taken before it would block exchanges until a reload.
// (Double taps before that are stopped by the form's own ref.)
let exchangeInFlight = false

/** Test hook. */
export function resetExchangeGuard() {
  exchangeInFlight = false
}

export function useExchange() {
  const obtainSigner = useObtainSigner()
  const wallet = useWallet()

  const exchange = async (amount: number) => {
    if (exchangeInFlight)
      return
    track('exchange_started')
    let owned = false

    // True once the signed USDT tx was handed to the server: from then on an
    // error does not prove that nothing was sent.
    let submitted = false
    let usdtTxid: string | undefined

    // Taken after the passcode: leaving the passcode screen with Back never
    // resolves authenticate(), and a hold taken before it would never be released.
    let releaseClosing: (() => void) | undefined
    try {
      // In-app wallet: the passcode screen redirects to the in-progress screen.
      // Connected wallet: no passcode, go there ourselves (it shows the prompt).
      if (!isMnemonicWallet(wallet))
        navigate(ROUTES.TRANSACTION_IN_PROGRESS)
      const signer = await obtainSigner({
        redirectTo: ROUTES.TRANSACTION_IN_PROGRESS,
      })
      if (exchangeInFlight)
        return
      exchangeInFlight = true
      owned = true
      // Telegram asks "close anyway?" until the exchange settles.
      releaseClosing = holdClosingConfirmation()

      const address = await api.getBankAddress()

      // Same tx as before for the in-app wallet (100 TRX fee limit, default expiration).
      const tx = await buildUsdtTransfer(
        signer.address,
        address,
        amount,
        signer.external
          ? { feeLimitSun: EXTERNAL_FEE_LIMIT_SUN, expirationMs: EXTERNAL_EXPIRATION_MS, local: true }
          : { feeLimitSun: RELAY_FEE_LIMIT_SUN, expirationMs: RELAY_EXPIRATION_MS, local: true },
      )
      const signedTx = await signStep(signer, tx, {
        step: 1,
        total: 1,
        purpose: 'exchange',
        amount,
        token: 'USDT',
        to: address,
      }, new AbortController())
      assertStillValid(signer, [signedTx])
      usdtTxid = signedTx.txID

      submitted = true
      const response = await api.exchange(signedTx)

      if (response?.txid && response.status !== 'PENDING') {
        reportOutcome({ kind: 'exchange', status: 'submitted', token: 'TRX', txid: response.txid })
        return
      }
      // The server answered without a TRX txid, or 202 PENDING. The USDT may
      // already be on its way, so the user must check history rather than pay again.
      const error = getErrorInfo(new Error('Exchange answer has no txid'))
      reportOutcome({
        kind: 'exchange',
        status: 'unknown',
        token: 'USDT',
        txid: usdtTxid,
        error: { ...error, code: 'NO_TXID', outcomeUnknown: true },
      })
    }
    catch (caught) {
      // Back on the passcode screen: the form is back, nothing was signed or sent.
      if (!submitted && isAuthCancelled(caught))
        return
      // A connected wallet whose session ended: reconnect, like Send does.
      if (!submitted && isSignerError(caught) && caught.code === 'WALLET_NOT_CONNECTED' && isExternalWallet(wallet)) {
        toast.error(i18n.t('ownWallet.error.reconnect', { defaultValue: 'Reconnect your wallet to continue.' }))
        navigate(`${ROUTES.CONNECT_WALLET}?reconnect=${wallet.kind}&address=${wallet.address}`)
        return
      }
      if (!submitted && isSignerError(caught) && caught.code === 'WALLET_CANCELLED') {
        toast(i18n.t('ownWallet.cancelled', { defaultValue: 'Cancelled. Nothing was sent.' }))
        window.history.back()
        return
      }
      const error = getErrorInfo(caught)
      // May have happened: never "failed" (spec 009: UNKNOWN is never shown as failed).
      const unknown = submitted && exchangeMayHaveHappened(error)
      reportOutcome({
        kind: 'exchange',
        status: unknown ? 'unknown' : 'failed',
        token: 'USDT',
        txid: unknown ? (detailString(error, 'usdtTxid') ?? usdtTxid) : undefined,
        error,
      })
    }
    finally {
      releaseClosing?.()
      if (owned)
        exchangeInFlight = false
    }
  }

  return {
    exchange,
  }
}
