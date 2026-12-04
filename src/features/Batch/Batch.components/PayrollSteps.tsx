import { Caption, Steps } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * Where the user is in a batch: 1 recipients, 2 review and sign, 3 sending.
 * TGUI Steps bar plus a caption, so progress is not shown by colour alone.
 */
export function PayrollSteps({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useTranslation()
  const labels = {
    1: t('payroll.steps.recipients', 'Recipients'),
    2: t('payroll.steps.review', 'Review and sign'),
    3: t('payroll.steps.sending', 'Sending'),
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Steps count={3} progress={step} className="!p-0" />
      <Caption level="1" className="tabular text-ds-text-secondary">
        {t('payroll.steps.caption', { defaultValue: 'Step {{step}} of 3 · {{label}}', step, label: labels[step] })}
      </Caption>
    </div>
  )
}
