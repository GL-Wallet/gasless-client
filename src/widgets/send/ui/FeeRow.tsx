import type { FeeView } from '@/features/wallet-actions/transfer'
import { formatFee, numberToUnits } from '@/features/wallet-actions/transfer'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Cell } from '@telegram-apps/telegram-ui'
import { RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function usd(trx: number, usdPerTrx: number | undefined, locale: string) {
  return usdPerTrx ? formatUsd(Math.max(0.01, trx * usdPerTrx), locale) : undefined
}

/** "3.6 TRX" / "3.6–7 TRX" / "up to 0.35 TRX" and the USD line, from a FeeView. */
export function useFeeText(fee: FeeView, usdPerTrx: number | undefined) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  switch (fee.state) {
    case 'range': {
      const min = formatFee(fee.min)
      const max = formatFee(fee.max)
      const minUsd = usd(fee.min, usdPerTrx, lng)
      const maxUsd = usd(fee.max, usdPerTrx, lng)
      return {
        value: min === max
          ? t('send.fee.trx', { defaultValue: '{{fee}} TRX', fee: min })
          : t('send.fee.range', { defaultValue: '{{min}}–{{max}} TRX', min, max }),
        usd: minUsd && maxUsd ? (minUsd === maxUsd ? minUsd : `${minUsd}–${maxUsd}`) : undefined,
        hint: min === max ? undefined : t('send.fee.rangeHint', 'More if the recipient has never held USDT.'),
      }
    }
    case 'exact':
      return {
        value: t('send.fee.trx', { defaultValue: '{{fee}} TRX', fee: formatFee(fee.fee) }),
        usd: usd(fee.fee, usdPerTrx, lng),
        saving: fee.standard && fee.standard > fee.fee
          ? t('send.fee.saving', { defaultValue: 'Saves {{saved}} TRX vs a regular transfer', saved: formatFee((numberToUnits(fee.standard) - numberToUnits(Number(formatFee(fee.fee)))) / 1e6) })
          : undefined,
        warning: fee.higherThan
          ? t('send.fee.higher', {
              defaultValue: 'More than {{base}} TRX: this address has never held USDT, so the network charges about double.',
              base: formatFee(fee.higherThan),
            })
          : undefined,
      }
    case 'trx':
      return {
        value: fee.newAccount
          ? t('send.fee.trx', { defaultValue: '{{fee}} TRX', fee: formatFee(fee.fee) })
          : t('send.fee.upTo', { defaultValue: 'up to {{fee}} TRX', fee: formatFee(fee.fee) }),
        usd: usd(fee.fee, usdPerTrx, lng),
        hint: fee.newAccount
          ? t('send.fee.newAccount', 'New address: includes 1 TRX to activate it.')
          : t('send.fee.bandwidth', 'Often free: TRON gives every wallet a small daily allowance.'),
      }
    case 'standard':
      return { value: t('send.fee.standard', 'Standard network fee'), hint: t('transfer.optimizationDisabled', 'Fee optimisation is off for now.') }
    default:
      return { value: undefined }
  }
}

/**
 * One centred line above the keypad: the fee before anything else is known
 * (gap-analysis #1: the fee is visible before Continue).
 */
export function FeeLine({ fee, usdPerTrx, className }: { fee: FeeView, usdPerTrx?: number, className?: string }) {
  const { t } = useTranslation()
  const text = useFeeText(fee, usdPerTrx)
  if (fee.state === 'error') {
    return (
      <p className={cn('flex min-h-6 items-center justify-center gap-1 text-footnote text-ds-text-secondary', className)}>
        {t('send.fee.unavailableShort', 'Fee not loaded.')}
        <button type="button" onClick={fee.retry} className="inline-flex min-h-11 items-center gap-1 px-1 font-medium text-ds-link-strong">
          <RotateCw className="size-3.5" aria-hidden />
          {t('transfer.feeState.retry', 'Retry')}
        </button>
      </p>
    )
  }
  return (
    <p className={cn('tabular flex min-h-6 items-center justify-center gap-1 text-footnote text-ds-text-secondary', className)}>
      <span>{t('send.fee.label', 'Network fee')}</span>
      {text.value
        ? (
            <span className="text-ds-text">
              {text.value}
              {text.usd && <span className="text-ds-text-secondary">{` · ≈ ${text.usd}`}</span>}
            </span>
          )
        : <Skeleton className="h-4 w-24 rounded" />}
    </p>
  )
}

/** The fee as a Section Cell (recipient step, confirm sheet), with its explanation. */
export function FeeCell({ fee, usdPerTrx }: { fee: FeeView, usdPerTrx?: number }) {
  const { t } = useTranslation()
  const text = useFeeText(fee, usdPerTrx)
  if (fee.state === 'error') {
    return (
      <Cell
        multiline
        subtitle={(
          <span className="text-ds-danger">
            {fee.scope === 'exact'
              ? t('transfer.feeState.errorDescription', 'Sending is paused until the fee loads. Check your connection and try again.')
              : t('transfer.feeState.rangeErrorDescription', 'You\'ll see the exact fee after you enter the address.')}
          </span>
        )}
        after={(
          <Button size="s" mode="bezeled" className="min-h-11" onClick={fee.retry}>
            {t('transfer.feeState.retry', 'Retry')}
          </Button>
        )}
      >
        {t('transfer.feeState.errorTitle', 'Couldn\'t load the fee')}
      </Cell>
    )
  }
  const note = text.warning ?? text.hint ?? text.saving
  return (
    <Cell
      multiline
      subtitle={note ? <span className={text.warning ? 'text-ds-warning' : 'text-ds-text-secondary'}>{note}</span> : undefined}
      after={text.value
        ? (
            <span className="tabular flex flex-col items-end whitespace-nowrap py-1 text-right">
              <span className="text-body text-ds-text">{text.value}</span>
              {text.usd && <span className="text-subhead text-ds-text-secondary">{`≈ ${text.usd}`}</span>}
            </span>
          )
        : <Skeleton className="h-5 w-20 rounded" />}
    >
      {t('send.fee.label', 'Network fee')}
    </Cell>
  )
}
