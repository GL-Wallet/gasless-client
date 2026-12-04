import type { ReactNode } from 'react'
import { Keypad, PinDots } from '@/shared/ui/keypad'
import { Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m, useAnimationControls, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'

export interface PinPadProps {
  title: string
  subtitle?: string
  length: number
  value: string
  onDigit: (digit: string) => void
  onBackspace: () => void
  /** Increments on a wrong code: the dots shake (3 × 8 pt, 300 ms). */
  errorTick: number
  disabled?: boolean
  /** Under the keypad: "Use Face ID" or "Forgot passcode?". */
  footer?: ReactNode
  backspaceLabel: string
}

/**
 * Passcode unlock screen (iOS lock screen, Walt ref-41): title, the app's one
 * set of passcode dots and its one keypad (the shared Keypad's `pin` variant,
 * the same keys as passcode setup), and one text action at the bottom.
 */
export function PinPad({ title, subtitle, length, value, onDigit, onBackspace, errorTick, disabled, footer, backspaceLabel }: PinPadProps) {
  const reduced = useReducedMotion()
  const controls = useAnimationControls()

  useEffect(() => {
    if (!errorTick || reduced)
      return
    void controls.start({ x: [0, -8, 8, -8, 8, -8, 8, 0], transition: { duration: 0.3, ease: 'linear' } })
  }, [controls, errorTick, reduced])

  return (
    <div className="flex w-full flex-1 flex-col items-center">
      <div className="min-h-6 flex-[0.55]" />
      <header className="flex flex-col items-center gap-1 px-6 text-center">
        <Title level="2" weight="2" Component="h1" className="text-ds-text">{title}</Title>
        {subtitle && <Subheadline level="1" className="tabular max-w-80 text-ds-text-secondary">{subtitle}</Subheadline>}
      </header>

      <m.div animate={controls} className="mt-6">
        <PinDots length={length} filled={value.length} />
      </m.div>

      <div className="min-h-8 flex-1" />

      <Keypad
        variant="pin"
        letters
        decimal={null}
        captureKeyboard
        disabled={disabled}
        label={title}
        backspaceLabel={backspaceLabel}
        onKey={k => (k === 'backspace' ? onBackspace() : k === 'decimal' ? false : onDigit(k))}
      />

      <div className="mt-6 flex min-h-11 items-center">{footer}</div>
    </div>
  )
}
