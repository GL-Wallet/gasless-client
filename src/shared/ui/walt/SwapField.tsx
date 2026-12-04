import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Avatar, Tappable } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowUpDown } from 'lucide-react'
import { forwardRef } from 'react'

/** 56 for short values, 44 and 34 as the digits grow, so 9+ digits still fit on 390. */
function amountSize(text: string) {
  return text.length > 10 ? 'walt-swap__amount--s' : text.length > 7 ? 'walt-swap__amount--m' : ''
}

/**
 * One half of the Walt exchange screen (pattern 9, ref-23..25): the token icon and
 * label, an aside on the right (balance, Max), the big amount with the unit in hint
 * colour, and a 15 pt sub line (fiat value, minimum, or the error in red).
 * Layout only: the caller owns parsing, validation and the amount itself.
 */
export function SwapField({ icon, label, labelFor, aside, unit, sub, error, children, className }: {
  icon: string
  label: ReactNode
  /** The input id, so the label names it. */
  labelFor?: string
  aside?: ReactNode
  unit: ReactNode
  sub?: ReactNode
  error?: boolean
  /** SwapAmountInput or SwapAmountOutput. */
  children: ReactNode
  className?: string
}) {
  const Label = labelFor ? 'label' : 'span'
  return (
    <div className={cn('walt-swap', error && 'walt-swap--error', className)}>
      <div className="flex min-h-7 items-center gap-2">
        <Avatar size={28} src={icon} alt="" />
        <Label htmlFor={labelFor} className="walt-swap__label min-w-0 flex-1 truncate">{label}</Label>
        {aside && <span className="walt-swap__aside flex shrink-0 items-center">{aside}</span>}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <span className="walt-swap__unit">{unit}</span>
      </div>
      <div className="walt-swap__sub">{sub}</div>
    </div>
  )
}

export const SwapAmountInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { display: string }>(
  ({ display, className, ...props }, ref) => (
    <input ref={ref} {...props} className={cn('walt-swap__amount', amountSize(display), className)} />
  ),
)
SwapAmountInput.displayName = 'SwapAmountInput'

export function SwapAmountOutput({ value, muted }: { value: string, muted?: boolean }) {
  return <output className={cn('walt-swap__amount block truncate', amountSize(value), muted && 'walt-swap__amount--muted')}>{value}</output>
}

/** The accent text action in the label row ("Max", "Deposit"). */
export function SwapAsideAction({ children, onClick }: { children: ReactNode, onClick: () => void }) {
  return (
    <Tappable Component="button" type="button" onClick={onClick} className="-my-2 min-h-11 rounded-lg px-1 text-ds-link">
      {children}
    </Tappable>
  )
}

/** The hairline between the halves with the round swap button on its right end. */
export function SwapDivider({ onSwap, label }: { onSwap?: () => void, label: string }) {
  return (
    <div className="walt-swap-divider">
      {onSwap
        ? (
            <Tappable Component="button" type="button" onClick={onSwap} aria-label={label} className="walt-swap-divider__button walt-swap-divider__button--active">
              <ArrowUpDown />
            </Tappable>
          )
        : <span aria-hidden className="walt-swap-divider__button"><ArrowDown /></span>}
    </div>
  )
}
