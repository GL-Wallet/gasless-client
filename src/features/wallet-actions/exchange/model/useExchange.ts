import { useWallet } from '@/entities/wallet'

import { api } from '@/kernel/api'
import { useAuth } from '@/kernel/auth'
import { decryptAndGetWallet, tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { getErrorInfo } from '@/shared/lib/api-error'
import { holdClosingConfirmation } from '@/shared/lib/telegram'
import { useRef } from 'react'
import { reportOutcome } from '../../model/outcome'

export function useExchange() {
  const { authenticate } = useAuth()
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
      const passcode = await authenticate({
        redirectTo: ROUTES.TRANSACTION_IN_PROGRESS,
      })
      // Telegram asks "close anyway?" until the exchange settles.
      releaseClosing = holdClosingConfirmation()

      const { privateKey } = decryptAndGetWallet(
        wallet.encryptedMnemonic,
        passcode,
      )
      const address = await api.getBankAddress()

      const signedTx = await tronService.createAndSignTrc20Transaction(
        address,
        amount,
        privateKey,
      )
      usdtTxid = (signedTx as { txID?: string } | undefined)?.txID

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
