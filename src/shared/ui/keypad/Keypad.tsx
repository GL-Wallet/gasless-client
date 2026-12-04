import type { CSSProperties, ReactNode } from 'react'
import { mergeRefs, useDesktopAutoFocus } from '@/shared/lib/desktop-focus'
import { hapticImpact, hapticNotify, isDesktopPlatform } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Delete } from 'lucide-react'
import { memo, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { isCoveredByDialog, keypadKeyFromKeyboard } from './keyboard'

export type KeypadDigit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
export type KeypadKey = KeypadDigit | 'decimal' | 'backspace'

export interface KeypadExtraKey {
  /** Accessible name, e.g. "Use Face ID". */
  label: string
  icon: ReactNode
  onPress: () => void
}

export interface KeypadProps {
  /**
   * Called for every key. Return `false` when the key was refused (too many
   * decimals, max length): the keypad then plays the error haptic instead of
   * the tap haptic, so one press never fires two haptics.
   */
  onKey: (key: KeypadKey) => boolean | void
  /**
   * Label of the bottom-left decimal key, e.g. "," for ru/uk or "." for en.
   * `null` leaves the slot to `extraKey` (or empty): PIN pads.
   */
  decimal?: string | null
  /** A custom bottom-left key (e.g. biometry on an unlock screen). Used only when `decimal` is null. */
  extraKey?: KeypadExtraKey
  /** Phone-style letters under the digits (passcode screens). */
  letters?: boolean
  /** 'pin': 72 pt round keys (passcode screens); 'pad' (default): flat tiles for amounts. */
  variant?: 'pad' | 'pin'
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
  /** Hardware Enter: the screen's primary action (desktop). */
  onEnter?: () => void
  /** Hardware Escape: back (desktop). Ignored while a dialog covers the pad. */
  onEscape?: () => void
  /**
   * Hide the on-screen pad (default: on Telegram Desktop/macOS/Web, where the
   * physical keyboard types into the same model; pass `captureKeyboard`).
   */
  hidden?: boolean
}

/** True when keypads are hidden by default on this client (desktop platforms). */
export function keypadHiddenByDefault(): boolean {
  return isDesktopPlatform()
}

const DIGITS: KeypadDigit[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const LETTERS: Partial<Record<KeypadDigit, string>> = {
  2: 'ABC',
  3: 'DEF',
  4: 'GHI',
  5: 'JKL',
  6: 'MNO',
  7: 'PQRS',
  8: 'TUV',
  9: 'WXYZ',
}

/** iOS-style filled delete key glyph (28 pt), weighted like the digits. */
function BackspaceGlyph() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden className="size-7">
      <path fill="currentColor" d="M9.6 6h13.1A3.3 3.3 0 0 1 26 9.3v9.4a3.3 3.3 0 0 1-3.3 3.3H9.6a2.6 2.6 0 0 1-2-.9l-5-5.6a2.3 2.3 0 0 1 0-3l5-5.6a2.6 2.6 0 0 1 2-.9Z" />
      <path stroke="var(--ds-plain-bg)" strokeWidth="1.9" strokeLinecap="round" d="m12.6 10.4 7.2 7.2m0-7.2-7.2 7.2" />
    </svg>
  )
}

/**
 * The app's one numeric keypad (Telegram Wallet pattern): amount entry on Send
 * and passcode entry (onboarding setup and unlock). No OS keyboard jump in the
 * WebView, big 3x4 targets, instant press state (no animation: it is pressed
 * dozens of times per use).
 */
/** Memoised (perf): typing re-renders the amount, not the twelve keys. */
export const Keypad = memo(KeypadImpl)

function KeypadImpl({
  onKey,
  decimal = '.',
  extraKey,
  letters = false,
  variant = 'pad',
  repeatBackspace = true,
  captureKeyboard = false,
  haptics = true,
  disabled,
  label,
  backspaceLabel,
  className,
  style,
  onEnter,
  onEscape,
  hidden = keypadHiddenByDefault(),
}: KeypadProps) {
  const { t } = useTranslation()
  const latest = useRef(onKey)
  latest.current = onKey
  const actions = useRef({ onEnter, onEscape })
  actions.current = { onEnter, onEscape }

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

  const rootRef = useRef<HTMLDivElement>(null)
  // Desktop, hidden pad: a focused anchor so typing lands here at once (no click).
  const autoFocusRef = useDesktopAutoFocus<HTMLDivElement>(hidden && captureKeyboard && !disabled)
  useEffect(() => {
    if (!captureKeyboard || disabled)
      return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]') || e.metaKey || e.ctrlKey || e.altKey)
        return
      // A sheet or alert over the pad ("Forgot passcode?", Sign out) owns the keyboard.
      if (isCoveredByDialog(rootRef.current))
        return
      // Enter / Space on a key focused by Tab would press it a second time.
      if ((e.key === 'Enter' || e.key === ' ') && target?.closest('button') && rootRef.current?.contains(target)) {
        e.preventDefault()
        return
      }
      // Enter = the primary action, Escape = back; a focused button keeps its own Enter.
      if (e.key === 'Enter' && actions.current.onEnter && !target?.closest('button, a')) {
        e.preventDefault()
        actions.current.onEnter()
        return
      }
      if (e.key === 'Escape' && actions.current.onEscape) {
        e.preventDefault()
        actions.current.onEscape()
        return
      }
      const key = keypadKeyFromKeyboard(e, !!decimal)
      // A held digit is swallowed, not typed again.
      if (key)
        press(key)
      else if (!(e.repeat && /^[\d.,]$/.test(e.key)))
        return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [captureKeyboard, decimal, disabled, press])

  // Desktop: no on-screen pad; an empty anchor keeps the dialog check working.
  if (hidden)
    return <div ref={mergeRefs(rootRef, autoFocusRef)} tabIndex={-1} aria-label={label ?? t('keypad.label', 'Number pad')} data-keypad-hidden className="sr-only outline-none" />

  const isPin = variant === 'pin'
  const base = cn(
    'flex select-none flex-col items-center justify-center font-normal leading-none text-ds-text outline-none [-webkit-tap-highlight-color:transparent] [touch-action:manipulation] focus-visible:ring-2 focus-visible:ring-ds-accent disabled:opacity-40',
    // 'pin': iOS passcode keys (Walt): 76 pt flat circles in a low-contrast fill of
    // the page, lit at once on touch and fading back over 250 ms. 'pad': amount tiles.
    // 'pad': iOS keyboard geometry (Walt ref-08): keys with an 8 pt radius one
    // step lighter than the panel; press state is instant.
    isPin ? 'size-[76px] justify-self-center rounded-full text-[36px] transition-colors duration-[250ms] ease-out active:duration-0' : 'h-[clamp(38px,6.4svh,54px)] rounded-[12px] text-keypad-digit transition-[transform,background-color] duration-150 ease-out active:scale-[0.96] active:duration-0 motion-reduce:active:scale-100',
  )
  const digitCls = cn(base, 'tabular', isPin ? 'bg-ds-key active:bg-ds-key-pressed' : 'bg-ds-keypad-key active:bg-ds-keypad-key-pressed')
  const bare = cn(base, isPin ? 'active:bg-ds-fill' : 'active:bg-ds-keypad-key')

  const digit = (d: KeypadDigit) => (
    <button key={d} type="button" className={digitCls} disabled={disabled} aria-label={letters ? d : undefined} onClick={() => press(d)}>
      <span>{d}</span>
      {letters && (
        <span aria-hidden className={cn('mt-0.5 text-[10px] font-semibold leading-3 tracking-[0.2em]', !LETTERS[d] && 'invisible')}>
          {LETTERS[d] ?? '·'}
        </span>
      )}
    </button>
  )

  let bottomLeft: ReactNode = <span aria-hidden />
  if (decimal) {
    bottomLeft = (
      <button type="button" className={bare} disabled={disabled} aria-label={decimal} onClick={() => press('decimal')}>
        {decimal}
      </button>
    )
  }
  else if (extraKey) {
    bottomLeft = (
      <button type="button" className={bare} disabled={disabled} aria-label={extraKey.label} onClick={extraKey.onPress}>
        <span aria-hidden className="[&_svg]:size-7">{extraKey.icon}</span>
      </button>
    )
  }

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label ?? t('keypad.label', 'Number pad')}
      // A mouse click must not leave a key focused (Enter would press it again).
      onMouseDown={e => e.preventDefault()}
      // 'pad': its own full-bleed glass surface, a 20 pt rounded top, 6 pt gaps, 12 pt keys.
      className={cn('grid w-full grid-cols-3', isPin ? 'mx-auto max-w-[272px] gap-[22px]' : 'gap-1.5 rounded-t-[20px] bg-[color-mix(in_srgb,var(--ds-keypad-panel)_90%,transparent)] p-1.5 pt-2 shadow-[0_-0.5px_0_rgb(255_255_255/0.08)] backdrop-blur-xl backdrop-saturate-150', className)}
      style={style}
    >
      {DIGITS.map(digit)}
      {bottomLeft}
      {digit('0')}
      <button
        type="button"
        className={bare}
        disabled={disabled}
        aria-label={backspaceLabel ?? t('keypad.backspace', 'Delete')}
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
        {isPin ? <BackspaceGlyph /> : <Delete className="size-[26px]" strokeWidth={1.6} aria-hidden />}
      </button>
    </div>
  )
}
