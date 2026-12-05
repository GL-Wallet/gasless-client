import { Banner, Button, Subheadline } from '@telegram-apps/telegram-ui'
import { Bell, CheckCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { SettingsIcon } from '@/shared/ui/walt'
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
      <div role="status" className={cn('flex items-center gap-2 walt-card px-4 py-3 text-subhead text-ds-text', className)}>
        <CheckCheck className="size-5 shrink-0 text-ds-success" aria-hidden />
        <span>{t('notifications.prompt.enabled')}</span>
      </div>
    )
  }

  // Walt banner (TGUI Banner): 17 semibold title, 15 body, and a left-aligned row of a
  // 36 pt tonal button and a plain one, so it never competes with the screen's primary action.
  return (
    <Banner
      type="section"
      className={cn('walt-banner', className)}
      before={(
        <SettingsIcon color="accent">
          <Bell />
        </SettingsIcon>
      )}
      header={t('notifications.prompt.title')}
      description={(
        <>
          <Subheadline level="1" Component="span" className="block !text-ds-text-secondary">{t('notifications.prompt.description')}</Subheadline>
          {status === 'error' && (
            <Subheadline level="1" Component="span" role="alert" className="mt-1 block !text-ds-danger">{t('notifications.prompt.error')}</Subheadline>
          )}
        </>
      )}
    >
      <Button mode="bezeled" size="s" className="!min-h-11" onClick={enable} loading={status === 'requesting'} disabled={status === 'requesting'}>
        {t('notifications.prompt.enable')}
      </Button>
      <Button mode="plain" size="s" className="!min-h-11" onClick={dismiss} disabled={status === 'requesting'}>
        {t('notifications.prompt.later')}
      </Button>
    </Banner>
  )
}
