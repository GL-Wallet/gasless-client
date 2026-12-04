import { mainButton, secondaryButton, useSignal } from '@tma.js/sdk-react'
import { useEffect, useRef } from 'react'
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
}

type AnyBottomButton = typeof mainButton | typeof secondaryButton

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
function useBottomButton(button: AnyBottomButton, label: string, params: BottomButtonParams | null): boolean {
  const isMounted = useSignal(button.isMounted)
  const latest = useRef(params)
  latest.current = params

  useEffect(() => {
    if (!isMounted)
      return
    const listener = () => {
      const p = latest.current
      if (!p || p.loading || p.enabled === false || p.visible === false)
        return
      hapticImpact('light')
      p.onClick()
    }
    const off = safe(`${label} onClick`, () => button.onClick(listener))
    return () => {
      off?.()
    }
  }, [button, isMounted, label])

  const text = params?.text
  const visible = !!params && params.visible !== false
  const enabled = params?.enabled !== false
  const loading = !!params?.loading
  const shine = !!params?.shine

  useEffect(() => {
    if (!isMounted)
      return
    safe(`${label} setParams`, () => button.setParams({
      text: text || ' ',
      isVisible: visible,
      // Keep the spinner readable: a loading button stays "active" so the
      // client does not grey it out, while taps are ignored above.
      isEnabled: enabled || loading,
      isLoaderVisible: loading,
      hasShineEffect: shine,
    }))
  }, [button, isMounted, label, text, visible, enabled, loading, shine])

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
