import type { TransferOutcome } from './useUsdtTransfer'
import { getPrivateKeyFromPasscode, useWallet } from '@/entities/wallet'
import { tronService } from '@/kernel/tron'
import { getErrorInfo } from '@/shared/lib/api-error'
import { useCallback } from 'react'

interface TransferTrxProps {
  recipientAddress: string
  transferAmount: number
  userPasscode: string
}

export function useTrxTransfer() {
  const wallet = useWallet()

  const transferTrx = useCallback(
    async ({
      recipientAddress,
      transferAmount,
      userPasscode,
    }: TransferTrxProps): Promise<TransferOutcome> => {
      try {
        const privateKey = getPrivateKeyFromPasscode(
          wallet.encryptedMnemonic,
          userPasscode,
        )
        const txid = await tronService.sendTrx(
          recipientAddress,
          transferAmount,
          privateKey,
        )
        return txid
          ? { status: 'success', txid }
          : { status: 'rejected', error: new Error('TRX transfer failed') }
      }
      catch (error) {
        console.error('Error transferring TRX:', error)
        // A lost connection or timeout while broadcasting may still have put
        // the tx on-chain: report it as indeterminate, never as failed.
        return getErrorInfo(error).outcomeUnknown
          ? { status: 'indeterminate', error }
          : { status: 'rejected', error }
      }
    },
    [wallet.encryptedMnemonic],
  )

  return {
    transferTrx,
  }
}
