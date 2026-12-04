import type { InputHTMLAttributes } from 'react'
import { cn } from '@/shared/lib/utils'
import { forwardRef } from 'react'

/**
 * The bare big-number amount entry (Walt keypad screen): no box, tabular digits,
 * accent caret, the decimal keyboard. Its size comes from the parent (.walt-amount).
 * TGUI has no such input; this is the kit's one raw <input>.
 */
export const AmountInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    inputMode="decimal"
    autoComplete="off"
    enterKeyHint="done"
    placeholder="0"
    {...props}
    className={cn('ds-amount-input', className)}
  />
))
AmountInput.displayName = 'AmountInput'
