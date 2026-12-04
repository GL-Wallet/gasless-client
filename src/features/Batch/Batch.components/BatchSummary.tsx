import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { cn } from '@/shared/lib/utils'
import { formatToken } from '@/widgets/wallet-home'
import { Caption, Cell, Section, Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

interface BatchSummaryProps {
  balance: number
  totalAmount: number
  estimatedFee: number
  additionalFee: number
  totalFee: number
}

/**
 * Review rows: total, balance, network, and the fee in TRX (estimate,
 * reserve per transfer, total). Values and rounding are the same as before
 * the re-skin. A balance below the total is flagged here (display only: the
 * send handler still makes the real balance check).
 */
export function BatchSummary({ balance, totalAmount, estimatedFee, additionalFee, totalFee }: BatchSummaryProps) {
  const { t, i18n } = useTranslation()
  const usdt = (v: number) => formatToken(v, AVAILABLE_TOKENS.USDT, i18n.language)
  const trx2 = (v: number) => `${new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)} ${AVAILABLE_TOKENS.TRX}`
  const about = (v: string) => t('payroll.summary.about', { defaultValue: 'about {{value}}', value: v })

  const short = balance < totalAmount
  const rows = [
    { key: 'total', label: t('payroll.summary.total', 'Total to send'), value: usdt(totalAmount), strong: true },
    { key: 'balance', label: t('payroll.summary.balance', 'Your USDT balance'), value: usdt(balance), danger: short, note: short ? t('payroll.summary.notEnough', 'Not enough USDT for this batch') : undefined },
    { key: 'network', label: t('activity.detail.network', 'Network'), value: t('activity.detail.networkValue', { defaultValue: 'TRON ({{standard}})', standard: 'TRC-20' }) },
    { key: 'fee', label: t('payroll.summary.fee', 'Network fee'), value: trx2(estimatedFee) },
    { key: 'extra', label: t('payroll.summary.extra', 'Fee reserve'), value: about(trx2(additionalFee)) },
    { key: 'totalFee', label: t('payroll.summary.totalFee', 'Total fee'), value: about(trx2(totalFee)), strong: true },
  ]

  return (
    <Section
      footer={(
        <Section.Footer>
          <Caption level="1" className="block text-ds-text-secondary">
            {t('payroll.summary.policy', 'The fee is paid in TRX. We reserve the most it can cost and refund what isn\'t used when the batch finishes.')}
          </Caption>
        </Section.Footer>
      )}
    >
      {rows.map(r => (
        <Cell
          key={r.key}
          subtitle={r.note && <span className="text-ds-danger">{r.note}</span>}
          after={<Text weight={r.strong ? '2' : '3'} className={cn('tabular whitespace-nowrap text-ds-text', r.danger && 'text-ds-danger')}>{r.value}</Text>}
        >
          <span className={r.strong ? 'font-semibold' : 'text-ds-text-secondary'}>{r.label}</span>
        </Cell>
      ))}
    </Section>
  )
}
