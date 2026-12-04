import { useSessionExpired } from '@/shared/lib/net/session'
import { closeApp } from '@/shared/lib/telegram/closing'
import { Button } from '@/shared/ui/button'
import { useTranslation } from 'react-i18next'

/**
 * The backend refused our initData (older than 24 h). Only a fresh launch from
 * the bot signs a new one, so the app offers to close instead of retrying.
 */
export function SessionExpired() {
  const { t } = useTranslation()
  if (!useSessionExpired())
    return null
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
      data-testid="session-expired"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-ds-bg px-8 text-center"
    >
      <h2 id="session-expired-title" className="text-[20px] font-semibold text-ds-text">
        {t('session.expired.title', 'Session expired')}
      </h2>
      <p className="text-[15px] text-ds-text-secondary">
        {t('session.expired.text', 'Reopen Gasless from the bot to continue. Your wallet stays on this device.')}
      </p>
      <Button className="mt-2 w-full" onClick={closeApp}>
        {t('session.expired.close', 'Close Gasless')}
      </Button>
    </div>
  )
}
