import { Cell, Section, SegmentedControl, Text } from '@telegram-apps/telegram-ui'
import { Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { hapticSelection } from '@/shared/lib/telegram'

export type FeeToken = 'TRX' | 'USDT'

export interface FeeOptionsProps {
  feeToken: FeeToken
  onFeeTokenChange?: (token: FeeToken) => void
  /** Fee credit left from a failed v2 op (spec 010 §4, GET /api/v2/credit/:address). */
  credit?: { amount: number, token: FeeToken }
  /** False until the /v2 quote is wired: the control shows, but only TRX is selectable. */
  available: boolean
}

/**
 * Slot for the /v2 fee choice (spec 010 §11: quote `feeToken` "USDT" | "TRX",
 * credit used automatically). UI only, behind flag v2Fees. Until the v2 API is
 * wired, USDT is shown as "Soon" and the payment still pays its fee in TRX.
 */
export function FeeOptions({ feeToken, onFeeTokenChange, credit, available }: FeeOptionsProps) {
  const { t } = useTranslation()
  const choose = (token: FeeToken) => {
    if (token === feeToken || (!available && token !== 'TRX'))
      return
    hapticSelection()
    onFeeTokenChange?.(token)
  }
  return (
    <Section>
      {[
        <Cell
          key="fee-token"
          multiline
          subtitle={!available && <span className="text-ds-text-secondary">{t('send.feeOptions.soon', 'Paying the fee in USDT is coming soon.')}</span>}
          after={(
            <SegmentedControl className="!h-auto !w-[148px] !flex-none !bg-ds-fill" role="tablist" aria-label={t('send.feeOptions.payIn', 'Pay fee in')}>
              {(['TRX', 'USDT'] as const).map(tk => (
                <SegmentedControl.Item
                  key={tk}
                  selected={feeToken === tk}
                  aria-selected={feeToken === tk}
                  disabled={!available && tk !== 'TRX'}
                  aria-disabled={!available && tk !== 'TRX'}
                  className="!min-h-11 disabled:opacity-50"
                  onClick={() => choose(tk)}
                >
                  {tk}
                </SegmentedControl.Item>
              ))}
            </SegmentedControl>
          )}
        >
          {t('send.feeOptions.payIn', 'Pay fee in')}
        </Cell>,
        credit && credit.amount > 0 && (
          <Cell
            key="credit"
            before={<Ticket className="size-5 text-ds-link" aria-hidden />}
            after={<Text weight="2" className="tabular rounded-full bg-ds-accent-tint px-2.5 py-1 text-footnote text-ds-link-strong">{`${credit.amount} ${credit.token}`}</Text>}
          >
            {t('send.feeOptions.credit', 'Fee credit')}
          </Cell>
        ),
      ].filter(Boolean)}
    </Section>
  )
}
