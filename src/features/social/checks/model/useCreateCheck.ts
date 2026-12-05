import type { CheckStep } from './flow'
import type { StoredCheck } from './store'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { getPrivateKeyFromPasscode, useWallet } from '@/entities/wallet'
import { useTrc20Transfer } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import { api } from '@/kernel/api'
import { ignoreAuthCancel, useAuth } from '@/kernel/auth'
import { createMnemonicSigner } from '@/kernel/signer'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { holdClosingConfirmation } from '@/shared/lib/telegram'
import { numberToUnits, unitsToApiAmount } from '../../model/amount'
import { getCheckChainState } from './chain'
import { buildCheckLink, generateCheckKey } from './check-key'
import { checkCostTrx } from './cost'
import { runExclusive } from './exclusive'
import { useCheckFlowStore } from './flow'
import { decryptCheckKey, encryptCheckKey, saveCheck, updateCheck } from './store'

/** How long an unknown funding outcome blocks the TRX-only reclaim (see StoredCheck). */
const FUND_PENDING_MS = 30 * 60_000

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

  const createFunded = useCallback(async (amount: number, amountUnits: number, passcode: string) => {
    let checkAddress: string | undefined
    let step: CheckStep = 'save'
    // Money moves from here on: ask before Telegram closes the app.
    const release = holdClosingConfirmation()
    try {
      setFlow({ phase: 'working', step, amount })
      const key = generateCheckKey()
      checkAddress = key.address
      const info = await api.transferInfo(key.address)
      const { reserve, total, totalSun } = checkCostTrx(info.fee)
      if (numberToUnits(wallet.balances.TRX) < totalSun)
        throw new Error(t('social.checks.needTrx', 'You need about {{total}} TRX for network fees', { total: total.toFixed(1) }))
      if (numberToUnits(wallet.balances.USDT) < amountUnits)
        throw new Error(t('transfer.error.notEnoughBalance'))

      // Persist the key BEFORE moving money, so funds are never orphaned.
      const stored: StoredCheck = {
        address: key.address,
        encKey: encryptCheckKey(key.privateKey, passcode),
        amount,
        createdAt: Date.now(),
        status: 'creating',
      }
      await saveCheck(stored).catch(() => {
        throw new Error(t('social.checks.keyVerifyFailed', 'Could not save the check key in Telegram. No money moved.'))
      })
      // The read-back matched; also prove the stored copy decrypts to this key.
      if (decryptCheckKey(stored, passcode).toLowerCase() !== key.privateKey.toLowerCase())
        throw new Error(t('social.checks.keyVerifyFailed', 'Could not save the check key in Telegram. No money moved.'))

      step = 'activate'
      setFlow({ phase: 'working', step, amount })
      const walletKey = getPrivateKeyFromPasscode(wallet.encryptedMnemonic, passcode)
      await tronService.sendTrx(key.address, reserve, walletKey)
      if (!await waitForActivation(key.address))
        throw new Error(t('social.checks.activationTimeout', 'The check address was not activated in time. No USDT was sent. If TRX arrived later, reclaim it from “Your checks”.'))

      step = 'fund'
      setFlow({ phase: 'working', step, amount })
      const outcome = await transferUsdt({
        recipientAddress: key.address,
        depositAddress: info.address,
        transferAmount: amount,
        transactionFee: info.fee,
        signer: createMnemonicSigner(walletKey),
        optimization: info.optimization,
      })

      if (outcome.status === 'rejected')
        throw new Error(t('social.checks.fundRejected', 'The USDT transfer was refused. The check holds only TRX; you can take it back with Reclaim in “Your checks”.'))

      await updateCheck(key.address, {
        status: 'funded',
        fundTxid: outcome.status === 'success' ? outcome.txid : undefined,
        fundPendingUntil: outcome.status === 'indeterminate' ? Date.now() + FUND_PENDING_MS : undefined,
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
        step,
      })
    }
    finally {
      release()
    }
  }, [setFlow, t, transferUsdt, wallet.balances.TRX, wallet.balances.USDT, wallet.encryptedMnemonic])

  return useCallback(async (amountUnits: number) => {
    if (!Number.isSafeInteger(amountUnits) || amountUnits <= 0)
      return
    const amount = unitsToApiAmount(amountUnits)
    // Back on the passcode screen rejects (AuthCancelledError): stop quietly.
    // The guard starts after it: from here on money moves, once at a time.
    const passcode = await authenticate({ redirectTo: ROUTES.CHECKS_NEW }).catch((error: unknown) => {
      ignoreAuthCancel(error)
      return null
    })
    if (!passcode)
      return
    await runExclusive(() => createFunded(amount, amountUnits, passcode))
  }, [authenticate, createFunded])
}
