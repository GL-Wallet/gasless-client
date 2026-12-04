import { FLAGS } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { HandCoins, Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/** Home row: Request / Checks (each behind its flag). */
export function SocialActions({ className }: { className?: string }) {
  const { t } = useTranslation()
  if (!FLAGS.paymentRequests && !FLAGS.checks)
    return null

  return (
    <div className={cn('w-full flex gap-2', className)}>
      {FLAGS.paymentRequests && (
        <Button variant="outline" className="flex-1 gap-2 bg-transparent" onClick={() => navigate(ROUTES.PAYMENT_REQUEST)}>
          <HandCoins className="size-4" />
          {t('social.home.request', 'Request')}
        </Button>
      )}
      {FLAGS.checks && (
        <Button variant="outline" className="flex-1 gap-2 bg-transparent" onClick={() => navigate(ROUTES.CHECKS)}>
          <Ticket className="size-4" />
          {t('social.home.checks', 'Checks')}
        </Button>
      )}
    </div>
  )
}
