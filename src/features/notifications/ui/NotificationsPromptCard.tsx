import { cn } from '@/shared/lib/utils'
import { Button } from '@telegram-apps/telegram-ui'
import { Bell, CheckCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNotificationsPrompt } from '../model/useNotificationsPrompt'

/**
 * "Get a message when USDT arrives" card. Renders nothing unless it should ask.
 * Mount it where a notification is obviously useful: after a successful transfer
 * and on the Receive screen.
 */
export function NotificationsPromptCard({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { status, enable, dismiss } = useNotificationsPrompt()

  if (status === 'hidden')
    return null

  if (status === 'enabled') {
    return (
      <div role="status" className={cn('flex items-center gap-2 rounded-2xl bg-tg-section px-4 py-3 text-subhead text-ds-text', className)}>
        <CheckCheck className="size-5 shrink-0 text-ds-success" aria-hidden />
        <span>{t('notifications.prompt.enabled')}</span>
      </div>
    )
  }

  // Secondary card: bezeled + plain buttons, so it never competes with the screen's primary action.
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl bg-tg-section p-4', className)}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ds-accent-tint text-ds-link">
          <Bell className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="text-headline text-ds-text break-words">{t('notifications.prompt.title')}</p>
          <p className="text-subhead text-ds-text-secondary break-words">{t('notifications.prompt.description')}</p>
          {status === 'error' && (
            <p role="alert" className="text-subhead text-ds-danger break-words">{t('notifications.prompt.error')}</p>
          )}
        </div>
      </div>
      <div className="flex gap-2">
        <Button className="min-h-11 flex-1" mode="bezeled" size="m" onClick={enable} loading={status === 'requesting'} disabled={status === 'requesting'}>
          {t('notifications.prompt.enable')}
        </Button>
        <Button className="min-h-11" mode="plain" size="m" onClick={dismiss} disabled={status === 'requesting'}>
          {t('notifications.prompt.later')}
        </Button>
      </div>
    </div>
  )
}
