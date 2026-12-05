import { Button, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { BatchList } from '@/features/Batch'
import { batch } from '@/shared/api/batch'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { useMainButton } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection, NumberedCell } from '@/shared/ui/walt'
import '@/features/app-settings/ui/more-life.css'

/**
 * Payroll entry: the briefcase hero on its glow, "How it works" in three
 * numbered steps (the fee is shown before signing; fees are paid in TRX), then
 * the batch transfers, with "New batch transfer" as the one primary action.
 */
export function BatchPage() {
  const { t } = useTranslation()

  const { data, isError, error, refetch } = batch.getBatches.useQuery({
    refetchInterval: 30 * 1000,
  })

  const newText = t('activity.batch.new', 'New batch transfer')
  const startNew = () => navigateForward(ROUTES.PREPARE_BATCH)
  const native = useMainButton({ text: newText, onClick: startNew })

  return (
    <div className="walt-stagger flex w-full flex-1 flex-col gap-5 [&_section]:!m-0">
      <header className="ml-hero">
        <span aria-hidden className="ml-ambient" style={{ ['--ml-ambient' as string]: 'var(--ds-tile-indigo)' }} />
        <m.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop}>
          <Sticker name={STICKER_FOR.payrollIntro} size={88} loop="once" />
        </m.span>
        <Title level="2" weight="1" Component="h1" className="text-ds-text">{t('payroll.title', 'Payroll')}</Title>
        <Text Component="span" className="walt-text-15 text-ds-text-secondary">{t('payroll.lead', 'Pay many TRON addresses in one go: one review, one signature.')}</Text>
      </header>

      <InsetSection header={t('payroll.how.title', 'How it works')}>
        <NumberedCell n={1} title={t('payroll.how.list', 'Paste a list')} subtitle={t('payroll.how.listSub', 'Addresses and USDT amounts, one per line.')} />
        <NumberedCell n={2} title={t('payroll.how.review', 'Check the total and the fee')} subtitle={t('payroll.how.reviewSub', 'You see the fee before you sign.')} />
        <NumberedCell n={3} title={t('payroll.how.sign', 'Sign once')} subtitle={t('payroll.how.signSub', 'Gasless sends every transfer and shows each result.')} />
      </InsetSection>

      {isError && !data
        ? (
            <ErrorPlaceholder
              title={t('batch.stepError.listTitle')}
              description={t('batch.stepError.readDescription')}
              error={getErrorInfo(error)}
              onRetry={() => refetch()}
            />
          )
        : (
            <div className="flex flex-col gap-1.5">
              <Subheadline level="1" Component="h2" className="px-4 text-ds-text-secondary">{t('payroll.list', 'Your batches')}</Subheadline>
              <BatchList data={data} />
            </div>
          )}

      {!native && <Button mode="filled" size="l" stretched onClick={startNew}>{newText}</Button>}
    </div>
  )
}
