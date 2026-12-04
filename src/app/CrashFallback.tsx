import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { useTranslation } from 'react-i18next'

/**
 * Root error boundary fallback: a render error used to leave a bare "An error
 * has occurred" with no way out. Reload restarts the app; funds are on chain.
 */
export function CrashFallback({ eventId }: { eventId?: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-1 flex-col justify-center p-4">
      <ErrorState
        title={t('startup.crash.title', 'Something went wrong')}
        description={t('startup.crash.text', 'The app hit an error. Your funds are safe. Reload to continue.')}
        errorId={eventId || undefined}
        actions={<Button onClick={() => window.location.reload()}>{t('startup.crash.reload', 'Reload')}</Button>}
      />
    </div>
  )
}
