import { Button } from '@/shared/ui/button'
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
      <div role="status" className={`flex items-center gap-2 rounded-lg border border-input p-4 text-sm ${className ?? ''}`}>
        <CheckCheck className="size-4 shrink-0 text-green-500" />
        <span>{t('notifications.prompt.enabled')}</span>
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-3 rounded-lg border border-input bg-card/60 dark:bg-secondary/60 p-4 ${className ?? ''}`}>
      <div className="flex items-start gap-3">
        <Bell className="size-5 shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="font-semibold break-words">{t('notifications.prompt.title')}</p>
          <p className="text-sm text-muted-foreground break-words">{t('notifications.prompt.description')}</p>
          {status === 'error' && (
            <p className="text-sm text-destructive break-words">{t('notifications.prompt.error')}</p>
          )}
        </div>
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={enable} isLoading={status === 'requesting'} disabled={status === 'requesting'}>
          {t('notifications.prompt.enable')}
        </Button>
        <Button variant="outline" onClick={dismiss} disabled={status === 'requesting'}>
          {t('notifications.prompt.later')}
        </Button>
      </div>
    </div>
  )
}
