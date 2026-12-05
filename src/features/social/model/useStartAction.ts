import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
// Runs the startapp action once per launch, after the wallet is unlocked
// (called from HomePage, which sits behind withAuth).
import { isMnemonicWallet, useWalletStore } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { storageGet, storageSet } from '@/shared/lib/safe-storage'
import { getLaunchId, getStartParam } from '@/shared/lib/telegram'
import { findPaidRequest } from './paid-requests'
import { parseStartParam, startActionHandledKey } from './start-param'
import { payRequestPath, startScreenPath, startTxPath } from './start-route'

const HANDLED_KEY = 'gasless:start-action-handled'
/** Fallback when sessionStorage is blocked: handled once per page load. */
let handledInMemory: string | null = null

function isHandled(key: string): boolean {
  return handledInMemory === key || storageGet('session', HANDLED_KEY) === key
}

function markHandled(key: string) {
  handledInMemory = key
  storageSet('session', HANDLED_KEY, key)
}

/**
 * A payment request link still to be opened on this launch (`pay_<id>`, not handled yet).
 * Read during render, so Home can skip painting and the checkout is the first screen
 * after the passcode.
 */
export function pendingPayRequest(): string | null {
  if (!SHIPPED.paymentRequests)
    return null
  const raw = getStartParam()
  if (!raw)
    return null
  const action = parseStartParam(raw)
  if (action?.type !== 'pay')
    return null
  return isHandled(startActionHandledKey(raw, getLaunchId())) ? null : action.requestId
}

/** Runs the launch action; true while Home should not paint (a pay link is about to open). */
export function useStartAction(): boolean {
  const { t } = useTranslation()
  // withAuth renders Home while still locked and only then redirects to the passcode:
  // wait until the wallet is open, or the launch action would run before (and around)
  // the passcode screen. Connected-only wallets have no passcode.
  const { authenticated } = useAuth()
  const hasMnemonic = useWalletStore(store => store.addresses.some(isMnemonicWallet))
  const ready = authenticated || !hasMnemonic

  useEffect(() => {
    if (!ready)
      return
    const raw = getStartParam()
    if (!raw)
      return
    const handled = startActionHandledKey(raw, getLaunchId())
    if (isHandled(handled))
      return
    const action = parseStartParam(raw)
    if (!action || action.type === 'referral')
      return
    markHandled(handled)

    if (action.type === 'open') {
      const to = startScreenPath(action.screen, { paymentRequests: SHIPPED.paymentRequests })
      if (to)
        navigate(to)
      return
    }

    if (action.type === 'tx') {
      navigate(startTxPath(action.txid))
      return
    }

    if (action.type === 'claim' && SHIPPED.checks) {
      navigate(ROUTES.CLAIM_CHECK)
      return
    }

    if (action.type === 'pay' && SHIPPED.paymentRequests) {
      // Straight into the checkout (the payer opened the link to pay). It shows who asks,
      // the amount and note, and its own expired / already-paid states; nothing is sent
      // until the payer confirms with the passcode.
      if (findPaidRequest(action.requestId))
        toast(t('social.pay.maybePaid', 'This request may already be paid'))
      // Out of the effect: navigateForward flushes synchronously, which React refuses inside
      // a commit (after the PIN tap), and the push animation would capture a blank Home.
      const to = payRequestPath(action.requestId)
      queueMicrotask(() => navigateForward(to))
    }
  }, [t, ready])

  return ready && pendingPayRequest() !== null
}
