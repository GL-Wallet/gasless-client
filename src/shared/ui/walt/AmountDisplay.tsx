import type { ReactNode } from 'react'
import { Subheadline } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'

const SIZE = { s: 'walt-amount--m', r: 'walt-amount--40', m: 'walt-amount--l', l: '' } as const

/**
 * Walt big amount (ref-08 transfer, ref-32 asset): bold tabular digits with the unit in
 * hint colour next to them, and an optional fiat line under it. Display only: pass the
 * already formatted value (e.g. a NumberFlow element); it never parses or rounds.
 */
export function AmountDisplay({ value, unit, sub, size = 'l', className }: {
  value: ReactNode
  unit?: ReactNode
  /** The line under the amount (fiat value, rate, error). */
  sub?: ReactNode
  /** l: 56 (amount entry), m: 44 (asset hero), r: 40 (review sheet hero), s: 34 (cards). */
  size?: keyof typeof SIZE
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center text-center', className)}>
      <div className={cn('walt-amount flex items-baseline justify-center gap-2', SIZE[size])}>
        <span className="tabular">{value}</span>
        {unit && <span className="walt-amount__unit">{unit}</span>}
      </div>
      {sub && <Subheadline className="mt-1 block !text-ds-text-secondary">{sub}</Subheadline>}
    </div>
  )
}
