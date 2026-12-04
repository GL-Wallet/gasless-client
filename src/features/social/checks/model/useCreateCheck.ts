import { getPrivateKeyFromPasscode, useWallet } from '@/entities/wallet'
import { useTrc20Transfer } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import { api } from '@/kernel/api'
import { useAuth } from '@/kernel/auth'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { toUsdtUnits } from '../../model/format'
import { getCheckChainState } from './chain'
import { buildCheckLink, generateCheckKey } from './check-key'
import { checkCostTrx } from './cost'
import { useCheckFlowStore } from './flow'
import { encryptCheckKey, saveCheck, updateCheck } from './store'

/** TronWeb can return a txid for a refused broadcast: wait until the account exists. */
async function waitForActivation(address: string, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const state = await getCheckChainState(address).catch(() => null)
    if (state?.exists && state.trxSun > 0)
      return true
    await new Promise(r => setTimeout(r, 3000))
  }
  return false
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
      if (!await waitForActivation(key.address))
        throw new Error(t('social.checks.activationTimeout', 'The check address was not activated in time. No USDT was sent. If TRX arrived later, reclaim it from “Your checks”.'))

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
        throw new Error(t('social.checks.fundRejected', 'The USDT transfer was refused. The check holds only TRX; you can take it back with Reclaim in “Your checks”.'))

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
