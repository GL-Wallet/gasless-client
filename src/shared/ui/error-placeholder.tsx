import type { AppErrorInfo } from '@/shared/lib/api-error'
import { Button, Caption, Placeholder } from '@telegram-apps/telegram-ui'
import { CloudOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * A load failed and the screen has nothing to show: TGUI Placeholder on the
 * section surface, what happened, what to do, a filled "Try again" (theme
 * button colours), and the support id as a quiet caption. Raw server text is
 * left out on purpose. For a failed action (claim, sign) keep ErrorState.
 */
export function ErrorPlaceholder({ title, description, error, onRetry }: { title: string, description: string, error?: AppErrorInfo, onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="rounded-2xl bg-tg-section px-2 py-2">
      <Placeholder
        header={title}
        description={<span className="text-ds-text-secondary">{description}</span>}
        action={(
          <div className="flex flex-col items-center gap-2">
            <Button mode="filled" size="m" className="!min-h-11" onClick={onRetry}>{t('shared.error.retry', 'Try again')}</Button>
            {error && (
              <Caption level="1" className="tabular select-all text-ds-text-secondary">
                {t('shared.error.supportId', { defaultValue: 'Support ID: {{id}}', id: error.operationId })}
              </Caption>
            )}
          </div>
        )}
      >
        <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-ds-danger-bg text-ds-danger">
          <CloudOff className="size-8" />
        </span>
      </Placeholder>
    </div>
  )
}
