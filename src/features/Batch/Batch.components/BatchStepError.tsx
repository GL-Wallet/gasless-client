import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { describeError } from '@/shared/lib/error-copy'
import { ErrorState } from '@/shared/ui/error-state'
import { Button } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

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
  const info = toErrorInfo(error)
  const copy = describeError(info, t)
  // May already be paid / still confirming (spec 009): never offer to send again.
  const followUp = copy?.action === 'history'

  return (
    <ErrorState
      title={t(titleKey)}
      description={description ?? copy?.message ?? t(descriptionKey)}
      error={info}
      tone={followUp ? 'warning' : 'danger'}
      actions={followUp
        ? (
            <Button type="button" mode="bezeled" size="m" onClick={() => navigate(ROUTES.BATCH, { replace: true })}>
              {t('batch.stepError.openList', 'Open payouts')}
            </Button>
          )
        : (
            <Button type="button" mode="bezeled" size="m" onClick={onRetry}>
              {t('shared.error.retry', 'Try again')}
            </Button>
          )}
    />
  )
}
