import type { CSSProperties } from 'react'
import { hapticImpact, hapticNotify } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Delete } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'

export type KeypadDigit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
export type KeypadKey = KeypadDigit | 'decimal' | 'backspace'

export interface KeypadProps {
  /**
   * Called for every key. Return `false` when the key was refused (too many
   * decimals, max length): the keypad then plays the error haptic instead of
   * the tap haptic, so one press never fires two haptics.
   */
  onKey: (key: KeypadKey) => boolean | void
  /**
   * Label of the bottom-left key, e.g. "," for ru/uk or "." for en. `null`
   * leaves the slot empty (PIN pads).
   */
  decimal?: string | null
  /** Holding backspace repeats it (iOS keyboard behaviour). Default true. */
  repeatBackspace?: boolean
  /** Also accept digits, "," "." and Backspace from a hardware keyboard. Ignored while a text field has focus. */
  captureKeyboard?: boolean
  /** Default true: `hapticImpact('light')` per key, `hapticNotify('error')` on refusal. */
  haptics?: boolean
  disabled?: boolean
  /** Accessible name of the pad. */
  label?: string
  /** Accessible name of the backspace key. */
  backspaceLabel?: string
  className?: string
  /** Inline style of the panel (e.g. the safe-area bottom padding). */
  style?: CSSProperties
}

const DIGITS: KeypadDigit[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * Numeric keypad (Telegram Wallet pattern): no OS keyboard jump in the
 * WebView, big 3x4 targets, instant press state (no animation: it is pressed
 * dozens of times per use). Shared by Send and onboarding; keep it generic.
 */
export function Keypad({
  onKey,
  decimal = '.',
  repeatBackspace = true,
  captureKeyboard = false,
  haptics = true,
  disabled,
  label = 'Keypad',
  backspaceLabel = 'Delete',
  className,
  style,
}: KeypadProps) {
  const latest = useRef(onKey)
  latest.current = onKey

  const press = useCallback((key: KeypadKey) => {
    if (disabled)
      return
    const accepted = latest.current(key) !== false
    if (!haptics)
      return
    if (accepted)
      hapticImpact('light')
    else
      hapticNotify('error')
  }, [disabled, haptics])

  // Backspace auto-repeat while held: first repeat after 450 ms, then every 75 ms.
  const repeatTimer = useRef<ReturnType<typeof setTimeout>>()
  const stopRepeat = useCallback(() => {
    clearTimeout(repeatTimer.current)
    repeatTimer.current = undefined
  }, [])
  useEffect(() => stopRepeat, [stopRepeat])
  // A hold that already repeated must not delete once more on release (click).
  const repeated = useRef(false)
  const startRepeat = useCallback(() => {
    repeated.current = false
    if (!repeatBackspace || disabled)
      return
    const tick = (delay: number) => {
      repeatTimer.current = setTimeout(() => {
        repeated.current = true
        if (latest.current('backspace') === false)
          return stopRepeat()
        tick(75)
      }, delay)
    }
    tick(450)
  }, [disabled, repeatBackspace, stopRepeat])

  useEffect(() => {
    if (!captureKeyboard || disabled)
      return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]') || e.metaKey || e.ctrlKey || e.altKey)
        return
      if (/^\d$/.test(e.key))
        press(e.key as KeypadDigit)
      else if ((e.key === '.' || e.key === ',') && decimal)
        press('decimal')
      else if (e.key === 'Backspace')
        press('backspace')
      else
        return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [captureKeyboard, decimal, disabled, press])

  // iOS keyboard geometry (Walt ref-08): full-bleed panel with a 16 pt rounded
  // top edge, 6 pt gaps and insets, keys with an 8 pt radius one step lighter
  // than the panel. Press state is instant (pressed dozens of times per use).
  const key = 'flex h-[clamp(46px,6.4svh,54px)] select-none items-center justify-center rounded-[8px] text-keypad-digit text-ds-text outline-none [-webkit-tap-highlight-color:transparent] [touch-action:manipulation] focus-visible:ring-2 focus-visible:ring-ds-accent disabled:opacity-40'
  const digit = `${key} bg-ds-keypad-key active:bg-ds-keypad-key-pressed tabular`
  const bare = `${key} active:bg-ds-keypad-key`

  return (
    <div
      role="group"
      aria-label={label}
      className={cn('grid grid-cols-3 gap-1.5 rounded-t-[16px] bg-ds-keypad-panel p-1.5', className)}
      style={style}
    >
      {DIGITS.map(d => (
        <button key={d} type="button" className={digit} disabled={disabled} onClick={() => press(d)}>
          {d}
        </button>
      ))}
      {decimal
        ? (
            <button type="button" className={bare} disabled={disabled} aria-label={decimal} onClick={() => press('decimal')}>
              {decimal}
            </button>
          )
        : <span aria-hidden />}
      <button type="button" className={digit} disabled={disabled} onClick={() => press('0')}>
        0
      </button>
      <button
        type="button"
        className={bare}
        disabled={disabled}
        aria-label={backspaceLabel}
        onClick={() => {
          if (repeated.current) {
            repeated.current = false
            return
          }
          press('backspace')
        }}
        onPointerDown={startRepeat}
        onPointerUp={stopRepeat}
        onPointerLeave={stopRepeat}
        onPointerCancel={stopRepeat}
        onContextMenu={e => e.preventDefault()}
      >
        <Delete className="size-[26px]" strokeWidth={1.6} aria-hidden />
      </button>
    </div>
  )
}
