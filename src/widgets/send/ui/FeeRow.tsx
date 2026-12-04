import type { FeeView } from '@/features/wallet-actions/transfer'
import type { ReactNode } from 'react'
import { formatFee, numberToUnits } from '@/features/wallet-actions/transfer'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Caption, Cell, Text } from '@telegram-apps/telegram-ui'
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
 * One quiet 13 pt hint under the asset chip: the fee in TRX before anything
 * else is known (gap-analysis #1: the fee is visible before Continue). One
 * range only; the dollar value waits for the review sheet.
 */
export function FeeLine({ fee, usdPerTrx, className }: { fee: FeeView, usdPerTrx?: number, className?: string }) {
  const { t } = useTranslation()
  const text = useFeeText(fee, usdPerTrx)
  if (fee.state === 'error') {
    return (
      <Caption level="1" Component="div" className={cn('flex min-h-5 items-center justify-center gap-1 text-ds-text-secondary', className)}>
        {t('send.fee.unavailableShort', 'Fee not loaded.')}
        <Button mode="plain" size="s" className="min-h-11" before={<RotateCw className="size-3.5" aria-hidden />} onClick={fee.retry}>
          {t('transfer.feeState.retry', 'Retry')}
        </Button>
      </Caption>
    )
  }
  return (
    <Caption level="1" Component="div" className={cn('tabular flex min-h-5 items-center justify-center gap-1 text-ds-text-secondary', className)}>
      <span>{t('send.fee.label', 'Network fee')}</span>
      {text.value
        ? <span>{text.value}</span>
        : <Skeleton className="h-3.5 w-24 rounded" />}
    </Caption>
  )
}

/**
 * The fee as one 44 pt Cell (review sheet): "3.14 TRX" with "≈ $0.87" after it.
 * Its explanation ("Saves…", a new-address warning) goes in the Section footer,
 * see `useFeeNote`.
 */
export function FeeCell({ fee, usdPerTrx, label }: { fee: FeeView, usdPerTrx?: number, label?: ReactNode }) {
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
  return (
    <Cell
      after={text.value
        ? (
            <Text className="tabular whitespace-nowrap text-ds-text">
              {text.value}
              {text.usd && <span className="text-ds-text-secondary">{` ≈ ${text.usd}`}</span>}
            </Text>
          )
        : <Skeleton className="h-5 w-20 rounded" />}
    >
      {label ?? t('send.fee.label', 'Network fee')}
    </Cell>
  )
}

/** The fee's one-line explanation for a Section footer, and whether it is a warning. */
export function useFeeNote(fee: FeeView, usdPerTrx?: number): { note?: string, warning: boolean } {
  const text = useFeeText(fee, usdPerTrx)
  if (fee.state === 'error')
    return { warning: false }
  return { note: text.warning ?? text.hint ?? text.saving, warning: !!text.warning }
}
