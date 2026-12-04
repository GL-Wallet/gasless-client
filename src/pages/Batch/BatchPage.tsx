import { BatchList } from '@/features/Batch'
import { batch } from '@/shared/api/batch'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { useMainButton } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection, NumberedCell } from '@/shared/ui/walt'
import { Button, LargeTitle, Subheadline } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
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
      <header className="flex flex-col items-center gap-2 pt-2 text-center">
        <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop}>
          <Sticker name={STICKER_FOR.payrollIntro} size={72} />
        </m.div>
        <LargeTitle weight="1" Component="h1" className="text-ds-text">{t('payroll.title', 'Payroll')}</LargeTitle>
        <Subheadline level="1" Component="p" className="max-w-[320px] text-balance text-ds-text-secondary">{t('payroll.lead', 'Pay many TRON addresses in one go: one review, one signature.')}</Subheadline>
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

      <InsetSection header={t('payroll.tips.title', 'How it works')}>
        <NumberedCell n={1} title={t('payroll.tips.1', 'Upload a CSV or paste from a sheet')} subtitle={t('payroll.tips.1Sub', 'Bad lines are shown with their line number, fix them in place.')} />
        <NumberedCell n={2} title={t('payroll.tips.2', 'Review and sign once')} subtitle={t('payroll.tips.2Sub', 'You see the total and the TRX fee before signing.')} />
        <NumberedCell n={3} title={t('payroll.tips.3', 'Save the list for next month')} subtitle={t('payroll.tips.3Sub', 'Retry only the failed rows, export a report.')} />
      </InsetSection>

      {!native && <Button mode="filled" size="l" stretched onClick={startNew}>{newText}</Button>}
    </div>
  )
}
