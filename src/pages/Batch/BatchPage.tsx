import { BatchList } from '@/features/Batch'
import { batch } from '@/shared/api/batch'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward } from '@/shared/lib/motion'
import { useMainButton } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { Button, LargeTitle, Subheadline } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/** Payroll: the batch transfers list, "New batch transfer" as the one primary action. */
export function BatchPage() {
  const { t } = useTranslation()

  const { data, isError, error, refetch } = batch.getBatches.useQuery({
    refetchInterval: 30 * 1000,
  })

  const newText = t('activity.batch.new', 'New batch transfer')
  const startNew = () => navigateForward(ROUTES.PREPARE_BATCH)
  const native = useMainButton({ text: newText, onClick: startNew })

  return (
    <div className="flex w-full flex-1 flex-col gap-5 [&_section]:!m-0">
      <header className="space-y-1 pt-2">
        <LargeTitle weight="1" Component="h1" className="text-ds-text">{t('payroll.title', 'Payroll')}</LargeTitle>
        <Subheadline level="1" Component="p" className="text-ds-text-secondary">{t('payroll.lead', 'Pay many TRON addresses in one go: one review, one signature.')}</Subheadline>
      </header>

      {isError && !data
        ? (
            <ErrorPlaceholder
              title={t('batch.stepError.listTitle')}
              description={t('batch.stepError.readDescription')}
              error={getErrorInfo(error)}
              onRetry={() => refetch()}
            />
          )
        : <BatchList data={data} />}

      {!native && <Button mode="filled" size="l" stretched onClick={startNew}>{newText}</Button>}
    </div>
  )
}
