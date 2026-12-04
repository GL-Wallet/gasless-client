import { mainButton, secondaryButton, themeParams, useSignal } from '@tma.js/sdk-react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { hapticImpact } from './haptics'
import { safe } from './safe'

export interface BottomButtonParams {
  text: string
  onClick: () => void
  /** Default true. A disabled button ignores taps. */
  enabled?: boolean
  /** Shows the native spinner and ignores taps. */
  loading?: boolean
  /** Default true. */
  visible?: boolean
  shine?: boolean
  /** SecondaryButton only: where it sits next to the MainButton. Telegram's default is 'left'. */
  position?: 'left' | 'right' | 'top' | 'bottom'
  /** Tap haptic. Default 'light'; 'medium' for commits such as Confirm and send. */
  haptic?: 'light' | 'medium'
}

type Hex = `#${string}`

function mix(a: Hex, b: Hex, amount: number): Hex {
  const pa = [1, 3, 5].map(i => Number.parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map(i => Number.parseInt(b.slice(i, i + 2), 16))
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`
}

/**
 * The section surface as an RGB value (the native button needs a colour, not a
 * CSS variable): section_bg, else the --ds-surface fallback (text mixed 9% into
 * the page in dark, white in light). Never pure black on the grey page.
 */
function surfaceColor(): Hex | undefined {
  const section = themeParams.sectionBgColor() as Hex | undefined
  if (section)
    return section
  const page = (themeParams.secondaryBgColor() ?? themeParams.bgColor()) as Hex | undefined
  const text = themeParams.textColor() as Hex | undefined
  if (!page || !text)
    return undefined
  return themeParams.isDark() ? mix(page, text, 0.09) : '#ffffff'
}

/**
 * Colours per state (Walt ref-08, ref-16): enabled main = accent; disabled main =
 * the same filled accent button at about 40% (mixed into the bottom bar colour,
 * since the native button takes no opacity), so it still reads as the CTA;
 * secondary = accent label on the surface.
 */
function buttonColors(which: 'mainButton' | 'secondaryButton', enabled: boolean, loading = false): { bgColor?: Hex, textColor?: Hex } {
  const surface = surfaceColor()
  if (which === 'secondaryButton')
    return { bgColor: surface, textColor: (themeParams.linkColor() ?? themeParams.buttonColor()) as Hex | undefined }
  if (!enabled) {
    const accent = themeParams.buttonColor() as Hex | undefined
    const label = (themeParams.buttonTextColor() ?? '#ffffff') as Hex
    const under = (themeParams.bottomBarBgColor() ?? themeParams.secondaryBgColor() ?? themeParams.bgColor()) as Hex | undefined
    if (!accent || !under)
      return { bgColor: surface, textColor: themeParams.hintColor() as Hex | undefined }
    return { bgColor: mix(accent, under, 0.6), textColor: mix(label, under, 0.45) }
  }
  const bg = themeParams.buttonColor() as Hex | undefined
  const text = themeParams.buttonTextColor() as Hex | undefined
  // Pressed and working: the label dims to 60 % next to the spinner, so it reads as "busy".
  return { bgColor: bg, textColor: loading && bg && text ? mix(text, bg, 0.4) : text }
}

type AnyBottomButton = typeof mainButton | typeof secondaryButton

/*
 * Sheets step over the native bottom buttons (GLASS-AND-LIFE G.5): while a
 * FloatingSheet is open the screen's MainButton/SecondaryButton hide, and they
 * come back with the same params when it closes. A sheet whose own action IS
 * the MainButton (send review, signing) opts out with `keepMainButton`.
 */
let suppressors = 0
const suppressListeners = new Set<() => void>()
function emitSuppress() {
  suppressListeners.forEach(l => l())
}
/** Hides the bottom buttons while `active`. Returns nothing; restores on cleanup. */
export function useSuppressBottomButtons(active: boolean): void {
  useEffect(() => {
    if (!active)
      return
    suppressors += 1
    emitSuppress()
    return () => {
      suppressors -= 1
      emitSuppress()
    }
  }, [active])
}
function useBottomButtonsSuppressed(): boolean {
  return useSyncExternalStore(
    (l) => {
      suppressListeners.add(l)
      return () => suppressListeners.delete(l)
    },
    () => suppressors > 0,
    () => false,
  )
}

/**
 * Taps this soon after the button changed its label are ignored. "Send" and
 * "Sign" are the same native button in the same place: without this, a quick
 * double tap on Send would sign before the user saw the confirm drawer.
 */
const RELABEL_COOLDOWN_MS = 400

/**
 * Drives one native bottom button (MainButton or SecondaryButton) from a screen.
 *
 * Returns true when the native button is in use. Screens hide their in-page
 * button in that case, and keep it as the fallback otherwise (old clients,
 * SecondaryButton before Bot API 7.10, plain browser without the dev mock).
 *
 * Pass `null` to hide the button. The button is hidden when the screen unmounts.
 * Only one screen at a time should drive each button.
 */
function useBottomButton(button: AnyBottomButton, label: 'mainButton' | 'secondaryButton', params: BottomButtonParams | null): boolean {
  const isMounted = useSignal(button.isMounted)
  const latest = useRef(params)
  latest.current = params
  const relabeledAt = useRef(0)

  useEffect(() => {
    if (!isMounted)
      return
    const listener = () => {
      const p = latest.current
      if (!p || p.loading || p.enabled === false || p.visible === false)
        return
      if (Date.now() - relabeledAt.current < RELABEL_COOLDOWN_MS)
        return
      hapticImpact(p.haptic ?? 'light')
      p.onClick()
    }
    const off = safe(`${label} onClick`, () => button.onClick(listener))
    return () => {
      off?.()
    }
  }, [button, isMounted, label])

  const suppressed = useBottomButtonsSuppressed()
  const text = params?.text
  const visible = !!params && params.visible !== false && !suppressed
  const enabled = params?.enabled !== false
  const loading = !!params?.loading
  const shine = !!params?.shine
  const position = params?.position

  // Cooldown only when the label CHANGES on a mounted button (e.g. Send -> Sign), so a tap meant
  // for the old label can't trigger the new action. The first label on screen open is tappable at once.
  const prevText = useRef(text)
  useEffect(() => {
    if (prevText.current !== undefined && prevText.current !== text)
      relabeledAt.current = Date.now()
    prevText.current = text
  }, [text])

  const isDark = useSignal(themeParams.isDark)
  useEffect(() => {
    if (!isMounted)
      return
    const colors = buttonColors(label, enabled || loading, loading)
    safe(`${label} setParams`, () => button.setParams({
      text: text || ' ',
      isVisible: visible,
      // Keep the spinner readable: a loading button stays "active" so the
      // client does not grey it out, while taps are ignored above.
      isEnabled: enabled || loading,
      isLoaderVisible: loading,
      hasShineEffect: shine,
      // Always sent: a position set by one screen must not stick to the next.
      ...(button === secondaryButton ? { position: position ?? 'left' } : {}),
      ...(colors.bgColor && { bgColor: colors.bgColor }),
      ...(colors.textColor && { textColor: colors.textColor }),
    }))
  }, [button, isMounted, label, text, visible, enabled, loading, shine, position, isDark])

  useEffect(() => () => {
    safe(`${label} hide`, () => button.setParams({ isVisible: false, isLoaderVisible: false }))
  }, [button, label])

  return isMounted
}

/** The primary action of a screen, as Telegram's MainButton (BottomButton). */
export function useMainButton(params: BottomButtonParams | null): boolean {
  return useBottomButton(mainButton, 'mainButton', params)
}

/** A secondary action next to the MainButton (Bot API 7.10+). */
export function useSecondaryButton(params: BottomButtonParams | null): boolean {
  return useBottomButton(secondaryButton, 'secondaryButton', params)
}

/**
 * True while Telegram's MainButton or SecondaryButton is on screen. The tab bar
 * hides then, so it never sits on top of the native bottom bar.
 */
export function useBottomButtonsVisible(): boolean {
  const mainMounted = useSignal(mainButton.isMounted)
  const secondaryMounted = useSignal(secondaryButton.isMounted)
  const mainVisible = useSignal(mainButton.isVisible)
  const secondaryVisible = useSignal(secondaryButton.isVisible)
  return (mainMounted && mainVisible) || (secondaryMounted && secondaryVisible)
}
