import { FLAGS } from '@/shared/config/flags'
import { prefersReducedMotion, SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify } from '@/shared/lib/telegram'
import { Button, Headline, IconButton, Subheadline } from '@telegram-apps/telegram-ui'
import { X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useIncomingRequestStore } from '../model/incoming-request'
import { PersonAvatar } from './kit/PersonAvatar'
import { PaySheet } from './PayRequestCheckout'
import './social.css'

/**
 * Incoming payment request (startapp=pay_<id>): a compact banner drops in from
 * the top of Home with the requester, amount and a Pay button. Pay morphs the
 * banner into the checkout (shared element `pay-request`, see social.css).
 */
export function IncomingRequestBanner() {
  const { t, i18n } = useTranslation()
  const pending = useIncomingRequestStore(s => s.request)
  const sheetId = useIncomingRequestStore(s => s.sheetId)
  const openSheet = useIncomingRequestStore(s => s.openSheet)
  const dismiss = useIncomingRequestStore(s => s.dismiss)
  // The banner steps aside while its sheet is open.
  const request = sheetId ? null : pending
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (pending)
      hapticNotify('warning')
  }, [pending])

  if (!FLAGS.paymentRequests)
    return null

  const pay = (id: string) => {
    hapticImpact('light')
    // Shared-element morph from the banner card into the sheet card (social.css).
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
    if (doc.startViewTransition && !prefersReducedMotion() && card.current) {
      // Only one element may carry the name per snapshot: the banner before, the sheet card after.
      const el = card.current
      el.style.setProperty('view-transition-name', 'pay-request')
      doc.startViewTransition(() => {
        el.style.removeProperty('view-transition-name')
        // The view transition snapshots the new state synchronously, so the sheet must render inside the callback.
        // eslint-disable-next-line react-dom/no-flush-sync
        flushSync(() => openSheet(id))
      })
    }
    else {
      openSheet(id)
    }
  }

  const amount = request && (request.amount === null
    ? t('social.request.anyAmount', 'Any amount')
    : `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(request.amount)} USDT`)

  return (
    <>
      <AnimatePresence>
        {request && (
          <m.div
            key={request.id}
            role="region"
            aria-label={t('social.pay.bannerLabel', 'Payment request')}
            data-testid="incoming-request-banner"
            initial={{ opacity: 0, height: 0, y: -12 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.17, ease: [0.4, 0, 1, 1] } }}
            transition={SPRING.sheet}
            className="social-ink"
          >
            <div
              ref={card}
              className="flex items-center gap-3 walt-card py-2.5 pl-3 pr-1"
            >
              {request.address && <PersonAvatar address={request.address} name={request.requesterName} size={40} />}
              <div className="min-w-0 flex-1">
                <Subheadline level="2" Component="p" className="line-clamp-2 break-words text-ds-text-secondary">
                  {request.requesterName
                    ? t('social.pay.bannerFrom', { defaultValue: '{{name}} requests', name: request.requesterName })
                    : t('social.pay.bannerTitle', 'Payment request')}
                  {request.note && ` · ${request.note}`}
                </Subheadline>
                <Headline weight="2" Component="p" className="tabular truncate text-ds-text">{amount}</Headline>
              </div>
              <Button
                mode="filled"
                size="s"
                className="min-h-11 shrink-0 !px-4"
                data-testid="incoming-request-pay"
                onClick={() => pay(request.id)}
              >
                {t('social.pay.bannerPay', 'Pay')}
              </Button>
              <IconButton mode="plain" size="s" className="!size-11 shrink-0" aria-label={t('social.pay.bannerDismiss', 'Dismiss')} onClick={dismiss}>
                <X className="size-5 text-ds-text-secondary" />
              </IconButton>
            </div>
          </m.div>
        )}
      </AnimatePresence>
      <PaySheet />
    </>
  )
}
