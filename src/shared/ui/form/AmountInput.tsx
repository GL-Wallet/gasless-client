import type { InputHTMLAttributes } from 'react'
import { forwardRef } from 'react'
import { mergeRefs, useDesktopAutoFocus } from '@/shared/lib/desktop-focus'
import { cn } from '@/shared/lib/utils'

/**
 * The bare big-number amount entry (Walt keypad screen): no box, tabular digits,
 * accent caret, the decimal keyboard. Its size comes from the parent (.walt-amount).
 * TGUI has no such input; this is the kit's one raw <input>.
 */
export const AmountInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => {
  // Desktop: the amount is focused on open (mobile: never, no keyboard jump).
  const focusRef = useDesktopAutoFocus<HTMLInputElement>(!props.disabled && !props.readOnly)
  return (
    <input
      ref={mergeRefs(ref, focusRef)}
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="done"
      placeholder="0"
      {...props}
      className={cn('ds-amount-input', className)}
    />
  )
})
AmountInput.displayName = 'AmountInput'
