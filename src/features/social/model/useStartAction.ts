// Runs the startapp action once per launch, after the wallet is unlocked
// (called from HomePage, which sits behind withAuth).
import { FLAGS } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { getStartParam } from '@/shared/lib/telegram'
import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { socialApi } from './api'
import { parseStartParam } from './start-param'
import { useTransferDraftStore } from './transfer-draft'

const HANDLED_KEY = 'gasless:start-action-handled'

export function useStartAction() {
  const { t } = useTranslation()

  useEffect(() => {
    const raw = getStartParam()
    if (!raw || sessionStorage.getItem(HANDLED_KEY) === raw)
      return
    const action = parseStartParam(raw)
    if (!action || action.type === 'referral')
      return
    sessionStorage.setItem(HANDLED_KEY, raw)

    if (action.type === 'claim' && FLAGS.checks) {
      navigate(ROUTES.CLAIM_CHECK)
      return
    }

    if (action.type === 'pay' && FLAGS.paymentRequests) {
      socialApi.getRequest(action.requestId)
        .then((request) => {
          if (request.expired) {
            toast.error(t('social.request.expired', 'This payment request has expired'))
            return
          }
          useTransferDraftStore.getState().setDraft({
            address: request.address,
            amount: request.amount,
            context: {
              kind: 'request',
              requestId: request.id,
              requesterName: request.requesterName,
              note: request.note,
            },
          })
          navigate(ROUTES.WALLET_TRANSFER)
        })
        .catch(() => toast.error(t('social.request.notFound', 'Payment request not found')))
    }
  }, [t])
}
