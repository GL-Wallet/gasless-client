import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Textarea } from '@telegram-apps/telegram-ui'
import { forwardRef, useCallback, useLayoutEffect, useRef } from 'react'
import { cn } from '@/shared/lib/utils'
import { assignRef, FieldLabel, FieldMessage } from './parts'

export interface TextAreaProps extends Omit<ComponentPropsWithoutRef<typeof Textarea>, 'status' | 'header' | 'className'> {
  /** Layout classes for the whole block. */
  className?: string
  /** A visible caption above the field. */
  label?: ReactNode
  /** Left side of the row inside the field, under the text (a counter, a status). */
  footer?: ReactNode
  /** Right side of that row: a Paste pill, a scan circle (FieldPill / FieldCircle). */
  actions?: ReactNode
  helper?: ReactNode
  /** Invalid: `true` draws the danger stroke; a node also replaces the helper line. */
  error?: ReactNode | boolean
  /** Machine text (batch lines): mono 13/20. */
  mono?: boolean
  /** Grows with the text from `rows` lines up (default on). */
  autoGrow?: boolean
}

/**
 * The one multi-line field: TGUI `Textarea` in the same filled surface as TextField
 * (section colour, radius 16, no border), growing with its text, with an optional
 * row inside the surface for a counter and actions (Paste, Scan).
 */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(({
  className,
  label,
  footer,
  actions,
  helper,
  error,
  mono,
  autoGrow = true,
  id,
  ...props
}, ref) => {
  const local = useRef<HTMLTextAreaElement | null>(null)
  const setRef = useCallback((el: HTMLTextAreaElement | null) => {
    local.current = el
    assignRef(ref, el)
  }, [ref])
  const messageId = id ? `${id}-message` : undefined
  const invalid = !!error
  const hasMessage = (!!error && error !== true) || !!helper

  useLayoutEffect(() => {
    const el = local.current
    if (!autoGrow || !el)
      return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [autoGrow, props.value])

  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      {label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <div className={cn('ds-field ds-field--textarea', invalid && 'ds-field--invalid', mono && 'ds-field--mono')}>
        <Textarea
          ref={setRef}
          id={id}
          className="ds-field__frame"
          aria-invalid={invalid || undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          {...props}
          onInput={(e) => {
            if (autoGrow) {
              const el = e.currentTarget
              el.style.height = 'auto'
              el.style.height = `${el.scrollHeight}px`
            }
            props.onInput?.(e)
          }}
        />
        {(footer || actions) && (
          <div className="ds-field__bar">
            <div className="min-w-0">{footer}</div>
            {actions && <div className="ds-field__actions">{actions}</div>}
          </div>
        )}
      </div>
      {hasMessage && <FieldMessage id={messageId} error={error} hint={helper} />}
    </div>
  )
})
TextArea.displayName = 'TextArea'
