import { cn } from '@/shared/lib/utils'
import numeral from 'numeral'
import { Skeleton } from './skeleton'

const sizes = {
  display: { text: 'text-display', token: 'text-title3', skeleton: 'h-11 w-40' },
  title: { text: 'text-title2', token: 'text-headline', skeleton: 'h-7 w-28' },
  body: { text: 'text-body', token: 'text-body', skeleton: 'h-5 w-16' },
} as const

/** Groups thousands with a thin space and keeps up to 4 decimals: 1 234.5 */
export function formatAmount(value: number | string, maxDecimals = 4): string {
  const n = typeof value === 'string' ? Number.parseFloat(value) : value
  if (!Number.isFinite(n))
    return '0'
  const pattern = maxDecimals > 0 ? `0,0.[${'0'.repeat(maxDecimals)}]` : '0,0'
  return numeral(n).format(pattern).replace(/,/g, ' ')
}

/**
 * Money value with tabular figures and the token as a quieter suffix.
 * `value === undefined` (or `loading`) renders a skeleton, never "-" or a bare token.
 */
export function Amount({
  value,
  token,
  size = 'body',
  loading,
  maxDecimals,
  prefix,
  className,
  tokenClassName,
}: {
  value: number | string | undefined | null
  token?: string
  size?: keyof typeof sizes
  loading?: boolean
  maxDecimals?: number
  /** e.g. "≈" or "−" */
  prefix?: string
  className?: string
  tokenClassName?: string
}) {
  const s = sizes[size]

  if (loading || value === undefined || value === null || value === '') {
    return (
      <span className={cn('inline-flex items-center', className)} aria-busy>
        <Skeleton className={cn(s.skeleton, 'rounded-md')} />
      </span>
    )
  }

  return (
    <span className={cn('tabular inline-flex items-baseline gap-1 whitespace-nowrap', s.text, className)}>
      {prefix && <span>{prefix}</span>}
      <span>{formatAmount(value, maxDecimals)}</span>
      {token && (
        <span className={cn('font-medium text-ds-text-secondary', s.token, tokenClassName)}>{token}</span>
      )}
    </span>
  )
}
