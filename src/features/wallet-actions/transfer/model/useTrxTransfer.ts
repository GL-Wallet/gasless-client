import type { TransferOutcome } from './useUsdtTransfer'
import type { Signer } from '@/kernel/signer'
import { useCallback } from 'react'
import { broadcastSigned, buildTrxTransfer, EXTERNAL_EXPIRATION_MS, toSun } from '@/kernel/tron'
import { getErrorInfo } from '@/shared/lib/api-error'
import { assertStillValid, signStep } from '../../model/signing'

interface TransferTrxProps {
  recipientAddress: string
  transferAmount: number
  signer: Signer
}

export function useTrxTransfer() {
  const transferTrx = useCallback(
    async ({
      recipientAddress,
      transferAmount,
      signer,
    }: TransferTrxProps): Promise<TransferOutcome> => {
      let submitted = false
      try {
        // Integer sun, rounded: Math.floor(0.29 * 1e6) would send 289999 (ui/send fix 161d2cc).
        const tx = await buildTrxTransfer(
          signer.address,
          recipientAddress,
          toSun(transferAmount),
          signer.external ? { expirationMs: EXTERNAL_EXPIRATION_MS, local: true } : {},
        )
        const signed = await signStep(signer, tx, {
          step: 1,
          total: 1,
          purpose: 'trx',
          amount: transferAmount,
          token: 'TRX',
          to: recipientAddress,
        }, new AbortController())
        assertStillValid(signer, [signed])
        submitted = true
        const txid = await broadcastSigned(signed)
        return { status: 'success', txid }
      }
      catch (error) {
        console.error('Error transferring TRX:', error)
        if (!submitted)
          return { status: 'rejected', error }
        // A lost connection or timeout while broadcasting may still have put
        // the tx on-chain: report it as indeterminate, never as failed.
        return getErrorInfo(error).outcomeUnknown
          ? { status: 'indeterminate', error }
          : { status: 'rejected', error }
      }
    },
    [],
  )

  return {
    transferTrx,
  }
}
