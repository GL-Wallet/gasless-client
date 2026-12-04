import { getErrorInfo } from '@/shared/lib/api-error'
import { ErrorState } from '@/shared/ui/error-state'
import { Button } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

interface Props {
  titleKey: string
  /** Specific reason (e.g. missing TRX); falls back to `descriptionKey`. */
  description?: string
  descriptionKey: string
  error: unknown
  onRetry: () => void
}

function toErrorInfo(error: unknown) {
  // Store steps sometimes keep a plain string as the error.
  if (typeof error === 'string')
    return getErrorInfo(new Error(error))
  return getErrorInfo(error)
}

/** Batch step failure: what happened, what to do, error id and Try again. */
export function BatchStepError({ titleKey, description, descriptionKey, error, onRetry }: Props) {
  const { t } = useTranslation()

  return (
    <ErrorState
      title={t(titleKey)}
      description={description ?? t(descriptionKey)}
      error={toErrorInfo(error)}
      actions={(
        <Button type="button" mode="bezeled" size="m" onClick={onRetry}>
          {t('shared.error.retry', 'Try again')}
        </Button>
      )}
    />
  )
}
