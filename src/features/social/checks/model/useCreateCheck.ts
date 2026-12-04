import { getPrivateKeyFromPasscode, useWallet } from '@/entities/wallet'
import { useTrc20Transfer } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import { api } from '@/kernel/api'
import { useAuth } from '@/kernel/auth'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { toUsdtUnits } from '../../model/format'
import { buildCheckLink, generateCheckKey } from './check-key'
import { useCheckFlowStore } from './flow'
import { encryptCheckKey, saveCheck, updateCheck } from './store'
import { BANDWIDTH_RESERVE_TRX } from './sweep'

/** TRX burned by the network to create (activate) a new account. */
export const ACTIVATION_TRX = 1.1

/**
 * TRX the sender pays to create a check of any amount:
 *  - TRX moved into the check: relay fee for the claim (worst case: empty recipient) + bandwidth
 *  - account activation (burned)
 *  - relay fee for funding the check with USDT (recipient is empty, so the higher fee)
 */
export function checkCostTrx(emptyRecipientFee: number) {
  const reserve = emptyRecipientFee + BANDWIDTH_RESERVE_TRX
  return { reserve, total: reserve + ACTIVATION_TRX + emptyRecipientFee + 0.7 }
}

export function useCreateCheck() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const { authenticate } = useAuth()
  const { transferUsdt } = useTrc20Transfer()
  const setFlow = useCheckFlowStore(s => s.set)

  return useCallback(async (rawAmount: number) => {
    const amount = toUsdtUnits(rawAmount)
    const passcode = await authenticate({ redirectTo: ROUTES.CHECKS })
    if (!passcode)
      return

    let checkAddress: string | undefined
    try {
      setFlow({ phase: 'working', step: t('social.checks.stepPrepare', 'Preparing the check…') })
      const key = generateCheckKey()
      checkAddress = key.address
      const info = await api.transferInfo(key.address)
      const { reserve, total } = checkCostTrx(info.fee)
      if (wallet.balances.TRX < total)
        throw new Error(t('social.checks.needTrx', 'You need about {{total}} TRX for network fees', { total: total.toFixed(1) }))
      if (wallet.balances.USDT < amount)
        throw new Error(t('transfer.error.notEnoughBalance'))

      // Persist the key BEFORE moving money, so funds are never orphaned.
      await saveCheck({
        address: key.address,
        encKey: encryptCheckKey(key.privateKey, passcode),
        amount,
        createdAt: Date.now(),
        status: 'creating',
      })

      setFlow({ phase: 'working', step: t('social.checks.stepActivate', 'Step 1/2: activating the check address…') })
      const walletKey = getPrivateKeyFromPasscode(wallet.encryptedMnemonic, passcode)
      await tronService.sendTrx(key.address, reserve, walletKey)

      setFlow({ phase: 'working', step: t('social.checks.stepFund', 'Step 2/2: moving {{amount}} USDT into the check…', { amount }) })
      const outcome = await transferUsdt({
        recipientAddress: key.address,
        depositAddress: info.address,
        transferAmount: amount,
        transactionFee: info.fee,
        userPasscode: passcode,
        optimization: info.optimization,
      })

      if (outcome.status === 'rejected')
        throw new Error(t('social.checks.fundRejected', 'The USDT transfer was refused. The check holds only TRX; you can reclaim it from “Your checks”.'))

      await updateCheck(key.address, {
        status: 'funded',
        fundTxid: outcome.status === 'success' ? outcome.txid : undefined,
      })
      setFlow({
        phase: 'created',
        link: buildCheckLink(key.privateKey),
        amount,
        address: key.address,
        pending: outcome.status === 'indeterminate',
      })
    }
    catch (error) {
      if (checkAddress)
        await updateCheck(checkAddress, { status: 'fund_failed' }).catch(() => {})
      setFlow({
        phase: 'error',
        address: checkAddress,
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }, [authenticate, setFlow, t, transferUsdt, wallet.balances.TRX, wallet.balances.USDT, wallet.encryptedMnemonic])
}
