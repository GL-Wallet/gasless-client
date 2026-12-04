import { isExternalWallet, isMnemonicWallet, useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { isSignerError } from '@/kernel/signer'
import { buildUsdtTransfer, EXTERNAL_EXPIRATION_MS, EXTERNAL_FEE_LIMIT_SUN, RELAY_FEE_LIMIT_SUN } from '@/kernel/tron'

import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { getErrorInfo } from '@/shared/lib/api-error'
import i18n from '@/shared/lib/i18n'
import { holdClosingConfirmation } from '@/shared/lib/telegram'
import { useRef } from 'react'
import toast from 'react-hot-toast'
import { navigate } from 'wouter/use-browser-location'
import { reportOutcome } from '../../model/outcome'
import { assertStillValid, signStep } from '../../model/signing'
import { useObtainSigner } from '../../model/useSigner'

export function useExchange() {
  const obtainSigner = useObtainSigner()
  const wallet = useWallet()
  // Ignores a second tap while an exchange is being signed/sent. Request
  // payloads and signing are unchanged (see spec 002, Sprint 2 for B1).
  const inFlight = useRef(false)

  const exchange = async (amount: number) => {
    if (inFlight.current)
      return
    inFlight.current = true
    track('exchange_started')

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
          : { feeLimitSun: RELAY_FEE_LIMIT_SUN },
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

      if (response?.txid) {
        reportOutcome({ kind: 'exchange', status: 'submitted', token: 'TRX', txid: response.txid })
        return
      }
      // The server answered without a TRX txid. The USDT may already be on its
      // way, so the user must check history rather than pay again.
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
      // 409 = the server already has this exchange: not a failure.
      const unknown = submitted && (error.outcomeUnknown || error.status === 409)
      reportOutcome({
        kind: 'exchange',
        status: unknown ? 'unknown' : 'failed',
        token: 'USDT',
        txid: unknown ? usdtTxid : undefined,
        error,
      })
    }
    finally {
      releaseClosing?.()
      inFlight.current = false
    }
  }

  return {
    exchange,
  }
}
