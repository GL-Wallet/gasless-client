// Runs the startapp action once per launch, after the wallet is unlocked
// (called from HomePage, which sits behind withAuth).
import { FLAGS } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { getLaunchId, getStartParam } from '@/shared/lib/telegram'
import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { socialApi } from './api'
import { useIncomingRequestStore } from './incoming-request'
import { findPaidRequest } from './paid-requests'
import { parseStartParam, startActionHandledKey } from './start-param'
import { startScreenPath, startTxPath } from './start-route'

const HANDLED_KEY = 'gasless:start-action-handled'

export function useStartAction() {
  const { t } = useTranslation()

  useEffect(() => {
    const raw = getStartParam()
    if (!raw)
      return
    const handled = startActionHandledKey(raw, getLaunchId())
    if (sessionStorage.getItem(HANDLED_KEY) === handled)
      return
    const action = parseStartParam(raw)
    if (!action || action.type === 'referral')
      return
    sessionStorage.setItem(HANDLED_KEY, handled)

    if (action.type === 'open') {
      const to = startScreenPath(action.screen, { paymentRequests: FLAGS.paymentRequests })
      if (to)
        navigate(to)
      return
    }

    if (action.type === 'tx') {
      navigate(startTxPath(action.txid))
      return
    }

    if (action.type === 'claim' && FLAGS.checks) {
      navigate(ROUTES.CLAIM_CHECK)
      return
    }

    if (action.type === 'pay' && FLAGS.paymentRequests) {
      // Home shows the request as a banner; nothing is prefilled or paid
      // until the user opens the checkout and confirms with the passcode.
      if (findPaidRequest(action.requestId)) {
        toast(t('social.pay.maybePaid', 'This request may already be paid'))
        return
      }
      socialApi.getRequest(action.requestId)
        .then((request) => {
          // Expired: the server hides who asked and where to pay; there is nothing to offer.
          if (request.expired || request.address === null) {
            toast(t('social.pay.expired', 'This request has expired'))
            return
          }
          useIncomingRequestStore.getState().show(request)
        })
        .catch(() => toast.error(t('social.request.notFound', 'Payment request not found. Ask for a new link.')))
    }
  }, [t])
}
