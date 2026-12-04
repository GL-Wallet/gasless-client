import type { ReactNode } from 'react'
import type { TextFieldProps } from './TextField'
import { mergeRefs, useDesktopAutoFocus } from '@/shared/lib/desktop-focus'
import { useReducedMotion } from '@/shared/lib/motion'
import { hapticNotify } from '@/shared/lib/telegram'
import { CircleX, ScanLine } from 'lucide-react'
import { m } from 'motion/react'
import { forwardRef, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldCircle, FieldMessage, FieldPill } from './parts'
import { TextField } from './TextField'

export interface AddressFieldProps extends Omit<TextFieldProps, 'actions' | 'error' | 'helper' | 'onChange' | 'value' | 'shape'> {
  value: string
  onValueChange: (value: string) => void
  /** Paste pill inside the empty field (the caller reads the clipboard and validates). */
  onPaste?: () => void
  /** The 44 pt glass scan circle next to the field. */
  onScan?: () => void
  /** Clear circle inside a filled field; defaults to onValueChange(''). */
  onClear?: () => void
  /** The problem with the value: danger stroke, one line, a short shake and the error haptic. */
  error?: ReactNode
  /** All good (e.g. "Valid TRON address"): a check and the line in green. */
  success?: ReactNode
  /** Neutral line (why the next step waits). */
  hint?: ReactNode
  /** id of the reserved status line (aria-describedby). */
  statusId?: string
  /** Focus on open on desktop platforms (never on mobile: no OS keyboard jump). */
  desktopAutoFocus?: boolean
}

/**
 * An address (or link) field: TextField + Paste pill (empty) or clear circle (filled)
 * inside, a glass scan circle next to it, and one reserved status line so nothing
 * below moves. Validation is the caller's: it passes `error` / `success` / `hint`.
 */
export const AddressField = forwardRef<HTMLInputElement, AddressFieldProps>(({
  value,
  onValueChange,
  onPaste,
  onScan,
  onClear,
  error,
  success,
  hint,
  statusId,
  className,
  fieldClassName,
  desktopAutoFocus = false,
  ...props
}, ref) => {
  const { t } = useTranslation()
  const focusRef = useDesktopAutoFocus<HTMLInputElement>(desktopAutoFocus)
  const reduced = useReducedMotion()
  // Shake once (4 pt, 2 cycles) with the error haptic when an error appears.
  const [shakeTick, setShakeTick] = useState(0)
  const hadError = useRef(false)
  useEffect(() => {
    if (error && !hadError.current) {
      setShakeTick(n => n + 1)
      hapticNotify('error')
    }
    hadError.current = !!error
  }, [error])

  return (
    <div className={className ?? 'flex flex-col'}>
      <div className="flex items-center gap-2">
        <m.div
          key={shakeTick}
          className="min-w-0 flex-1"
          animate={shakeTick && !reduced ? { x: [0, -4, 4, -4, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
        >
          <TextField
            ref={mergeRefs(ref, focusRef)}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-describedby={statusId}
            {...props}
            fieldClassName={fieldClassName ?? 'ds-field--address'}
            value={value}
            onChange={e => onValueChange(e.target.value)}
            error={!!error}
            actions={value
              ? (
                  <FieldCircle tone="muted" aria-label={t('form.clear', 'Clear')} onClick={onClear ?? (() => onValueChange(''))}>
                    <CircleX className="size-5" aria-hidden />
                  </FieldCircle>
                )
              : onPaste && <FieldPill onClick={onPaste}>{t('form.paste', 'Paste')}</FieldPill>}
          />
        </m.div>
        {onScan && (
          <FieldCircle tone="glass" aria-label={t('form.scan', 'Scan QR code')} onClick={onScan}>
            <ScanLine className="size-[22px]" strokeWidth={2} aria-hidden />
          </FieldCircle>
        )}
      </div>
      <FieldMessage id={statusId} reserve error={error} success={success} hint={hint} />
    </div>
  )
})
AddressField.displayName = 'AddressField'
