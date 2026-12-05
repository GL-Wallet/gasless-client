import type { ReactNode } from 'react'
import { Cell, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'

/**
 * A compact label / value row for quote tables (Walt ref-19 rate sheet, review order):
 * 40 pt high, the label in 15 pt hint colour, the value in body text on the right.
 * `value` undefined or false shows a skeleton while it loads.
 */
export function KeyValueCell({ label, value, className }: {
  label: ReactNode
  value: ReactNode | false | undefined
  className?: string
}) {
  return (
    <Cell
      className={cn('walt-cell--compact', className)}
      after={value ? <Text className="walt-kv__value">{value}</Text> : <Skeleton className="h-5 w-20" />}
    >
      <Subheadline level="1" className="walt-kv__label">{label}</Subheadline>
    </Cell>
  )
}
