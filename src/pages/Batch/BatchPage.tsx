import { BatchList } from '@/features/Batch'
import { batch } from '@/shared/api/batch'
import { getErrorInfo } from '@/shared/lib/api-error'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { ResponsivePageHeader } from '@/shared/ui/responsive-page-header'
import { useTranslation } from 'react-i18next'

export function BatchPage() {
  const { t } = useTranslation()

  const { data, isError, error, refetch } = batch.getBatches.useQuery({
    refetchInterval: 30 * 1000,
  })

  return (
    <div className="flex-1 flex flex-col gap-2">
      <ResponsivePageHeader
        title={t('batch.list.title')}
        className="min-h-1/6"
      />

      {isError && !data
        ? (
            <ErrorState
              title={t('batch.stepError.listTitle')}
              description={t('batch.stepError.readDescription')}
              error={getErrorInfo(error)}
              actions={(
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  {t('batch.button.retry')}
                </Button>
              )}
            />
          )
        : <BatchList data={data} />}
    </div>
  )
}
