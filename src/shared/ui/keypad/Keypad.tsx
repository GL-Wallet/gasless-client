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
  /** ABC/DEF letter sublabels under the digits (iOS number pad). Default true. */
  letters?: boolean
  /** Accessible name of the backspace key. */
  backspaceLabel?: string
  className?: string
  /** Inline style of the panel (e.g. the safe-area bottom padding). */
  style?: CSSProperties
}

const DIGITS: Array<[KeypadDigit, string]> = [
  ['1', ''],
  ['2', 'ABC'],
  ['3', 'DEF'],
  ['4', 'GHI'],
  ['5', 'JKL'],
  ['6', 'MNO'],
  ['7', 'PQRS'],
  ['8', 'TUV'],
  ['9', 'WXYZ'],
]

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
  letters = true,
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

  // iOS number pad geometry (Walt ref-08): full-bleed panel with a 16 pt
  // rounded top edge, 8 pt top and 6 pt side padding, 47 pt keys on a 6 pt
  // grid with an 8 pt radius, one step lighter than the panel, 25 pt digits
  // with 10 pt letters. Press state is instant (pressed dozens of times per use).
  const key = 'flex h-[47px] select-none flex-col items-center justify-center rounded-[8px] text-ds-text outline-none [-webkit-tap-highlight-color:transparent] [touch-action:manipulation] focus-visible:ring-2 focus-visible:ring-ds-accent disabled:opacity-40'
  const digit = `${key} bg-ds-keypad-key shadow-keypad active:bg-ds-keypad-key-pressed tabular`
  const bare = `${key} text-keypad-digit active:bg-ds-keypad-key`
  const face = (d: KeypadDigit, sub: string) => letters
    ? (
        <>
          <span className="text-keypad-digit-l">{d}</span>
          <span aria-hidden className="h-3 text-keypad-letters">{sub}</span>
        </>
      )
    : <span className="text-keypad-digit">{d}</span>

  return (
    <div
      role="group"
      aria-label={label}
      className={cn('grid grid-cols-3 gap-1.5 rounded-t-[16px] bg-ds-keypad-panel px-1.5 pt-2', className)}
      style={style}
    >
      {DIGITS.map(([d, sub]) => (
        <button key={d} type="button" className={digit} disabled={disabled} aria-label={d} onClick={() => press(d)}>
          {face(d, sub)}
        </button>
      ))}
      {decimal
        ? (
            <button type="button" className={bare} disabled={disabled} aria-label={decimal} onClick={() => press('decimal')}>
              {/* Same two-line stack as a digit key, so the glyph sits on the digits' baseline. */}
              <span className="text-keypad-decimal">{decimal}</span>
              {letters && <span aria-hidden className="h-3" />}
            </button>
          )
        : <span aria-hidden />}
      <button type="button" className={digit} disabled={disabled} aria-label="0" onClick={() => press('0')}>
        {face('0', '')}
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
