import { numberFormat } from '@/shared/lib/intl'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from './skeleton'

const sizes = {
  display: { text: 'text-display', token: 'text-title3', skeleton: 'h-11 w-40' },
  title: { text: 'text-title2', token: 'text-headline', skeleton: 'h-7 w-28' },
  body: { text: 'text-body', token: 'text-body', skeleton: 'h-5 w-16' },
} as const

/**
 * Groups thousands with a thin space (U+2009) and keeps up to 4 decimals: 1 234.5
 *
 * Uses the cached Intl formatter instead of numeral: numeral builds a format chain
 * per call, and this runs for every amount on every render (home asset rows, batch
 * rows, the exchange keypad figure on each keystroke). The rounding is done here so
 * the output matches numeral's `0,0.[0000]` to the character (numeral rounds with
 * `Math.round`, Intl rounds ties away from zero).
 */
export function formatAmount(value: number | string, maxDecimals = 4): string {
  const n = typeof value === 'string' ? Number.parseFloat(value) : value
  if (!Number.isFinite(n))
    return '0'
  const scale = 10 ** maxDecimals
  // Same rounding as numeral's `0,0.[0000]`: it rounds the DECIMAL form
  // (`value + 'e+' + precision`) so 12.34565 gives 12.3457, where `n * 10 ** 4`
  // is a hair under the tie (123456.49999999999) and would round down. `|| 0`
  // turns the -0 of Math.round(-0.5) into 0: numeral printed "0", not "-0".
  const rounded = (Math.round(Number(`${n}e+${maxDecimals}`)) / scale) || 0
  return numberFormat('en-US', { maximumFractionDigits: maxDecimals, minimumFractionDigits: 0 }).format(rounded).replace(/,/g, ' ')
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
