import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Caption, Input } from '@telegram-apps/telegram-ui'
import { forwardRef, useId } from 'react'
import { FieldLabel, FieldMessage } from './parts'

export interface TextFieldProps extends Omit<ComponentPropsWithoutRef<typeof Input>, 'before' | 'after' | 'status' | 'header' | 'className'> {
  /** Layout classes for the whole block (label + field + message), e.g. `flex-1`. */
  className?: string
  /** A visible caption above the field. A string also names the input. */
  label?: ReactNode
  /** An icon at the start, inside the field. */
  leading?: ReactNode
  /** Actions at the end, inside the field (a Paste pill, a clear or scan circle). */
  actions?: ReactNode
  /** The line under the field while all is well. */
  helper?: ReactNode
  /** Invalid: `true` draws the danger stroke; a node also replaces the helper line. */
  error?: ReactNode | boolean
  /** Show the characters left (needs maxLength) once fewer than 30 remain. */
  counter?: boolean
  /** `pill`: the search shape. */
  shape?: 'rounded' | 'pill'
  /** Extra class on the surface (.ds-field), e.g. ds-field--address. */
  fieldClassName?: string
}

/**
 * The one text field (owner: one kit, no hand-rolled inputs). TGUI `Input` inside a
 * filled surface: section colour, radius 16, no border, 48 tall, 17 pt text. Status
 * shows as a 1 pt danger stroke and one line under the field.
 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(({
  className,
  label,
  leading,
  actions,
  helper,
  error,
  counter,
  shape = 'rounded',
  fieldClassName,
  disabled,
  id,
  ...props
}, ref) => {
  const autoId = useId()
  const inputId = id ?? `${autoId}-input`
  const messageId = `${autoId}-message`
  const invalid = !!error
  const hasMessage = (!!error && error !== true) || !!helper
  const length = typeof props.value === 'string' ? props.value.length : 0
  const left = props.maxLength !== undefined ? props.maxLength - length : undefined
  const showCounter = counter && left !== undefined && left < 30
  const after = showCounter || actions
    ? (
        <span className="ds-field__actions">
          {showCounter && <Caption level="1" className="ds-field-counter pr-2.5">{left}</Caption>}
          {actions}
        </span>
      )
    : undefined
  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
      <div className={cn('ds-field', shape === 'pill' && 'ds-field--pill', invalid && 'ds-field--invalid', disabled && 'ds-field--disabled', fieldClassName)}>
        <Input
          ref={ref}
          id={inputId}
          className="ds-field__frame"
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={hasMessage ? messageId : props['aria-describedby']}
          before={leading ? <span className="ds-field__leading">{leading}</span> : undefined}
          after={after}
          {...props}
        />
      </div>
      {hasMessage && <FieldMessage id={messageId} error={error} hint={helper} />}
    </div>
  )
})
TextField.displayName = 'TextField'
