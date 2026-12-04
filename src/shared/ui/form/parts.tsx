import type { ComponentProps, ReactNode, Ref } from 'react'
import { cn } from '@/shared/lib/utils'
import { Button, Caption, IconButton } from '@telegram-apps/telegram-ui'
import { CircleCheck } from 'lucide-react'

/** The caption above a field (a Walt section header, 13 pt, never accent). */
export function FieldLabel({ children, htmlFor }: { children: ReactNode, htmlFor?: string }) {
  return (
    <Caption level="1" Component="label" htmlFor={htmlFor} className="ds-field-label block">
      {children}
    </Caption>
  )
}

/**
 * The one line under a field: an error (danger, announced), a success (check), or a hint.
 * `reserve` keeps the line even when empty so nothing below moves.
 */
export function FieldMessage({ id, error, success, hint, reserve, className }: {
  id?: string
  error?: ReactNode
  success?: ReactNode
  hint?: ReactNode
  reserve?: boolean
  className?: string
}) {
  const hasError = !!error && error !== true
  const content = hasError ? error : success || hint
  if (!content && !reserve)
    return null
  return (
    <div
      id={id}
      className={cn('ds-field-message', hasError && 'ds-field-message--error', !hasError && success && 'ds-field-message--success', className)}
      role={hasError ? 'alert' : undefined}
      aria-live="polite"
    >
      {!hasError && success && <CircleCheck className="size-3.5 shrink-0" strokeWidth={2.4} aria-hidden />}
      {content && <Caption level="1">{content}</Caption>}
    </div>
  )
}

/** A small tinted pill inside a field (Paste). TGUI Button, shaped by .ds-field-pill. */
export function FieldPill({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button type="button" mode="bezeled" size="s" className={cn('ds-field-pill', className)} {...props} />
}

/**
 * A circle action for a field: `tinted` inside a field (scan in a text area), `muted`
 * for clear, `glass` for the 44 pt scan circle next to a field. TGUI IconButton.
 */
export function FieldCircle({ tone = 'tinted', className, ...props }: ComponentProps<typeof IconButton> & { tone?: 'tinted' | 'muted' | 'glass' }) {
  return <IconButton type="button" mode="plain" size="s" className={cn('ds-field-circle', `ds-field-circle--${tone}`, className)} {...props} />
}

/** Merge a forwarded ref with a local one. */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function')
    ref(value)
  else if (ref)
    (ref as { current: T | null }).current = value
}
