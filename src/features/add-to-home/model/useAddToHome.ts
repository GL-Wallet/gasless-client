import type { HomeScreenState } from '@/shared/lib/telegram'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getHomeScreenStatus, hapticImpact, onHomeScreenAdded, requestAddToHomeScreen } from '@/shared/lib/telegram'
import { addToHomeStep } from './home-step'

// Per device on purpose (a shortcut is per device): localStorage, not CloudStorage.
// The key is shared with the add-to-home helpers, so nothing prompts twice.
const PROMPTED_KEY = 'gasless/a2hs-prompted'
const HIDDEN_KEY = 'gasless/a2hs-hidden'

function read(key: string): boolean {
  try {
    return !!localStorage.getItem(key)
  }
  catch {
    return false
  }
}

function write(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()))
  }
  catch {}
}

/**
 * Home screen shortcut state for this device. `canAdd` only when the client
 * supports it and the shortcut is not there yet (SDK checkHomeScreenStatus).
 */
export function useAddToHome() {
  const [status, setStatus] = useState<HomeScreenState | 'loading'>('loading')
  const [hidden, setHidden] = useState(() => read(HIDDEN_KEY))

  useEffect(() => {
    let cancelled = false
    getHomeScreenStatus()
      .then((s) => {
        if (!cancelled)
          setStatus(s)
      })
      // Never stuck on 'loading', never an unhandled rejection.
      .catch(() => {
        if (!cancelled)
          setStatus('unsupported')
      })
    const off = onHomeScreenAdded(() => setStatus('added'))
    return () => {
      cancelled = true
      off()
    }
  }, [])

  const add = useCallback(() => {
    hapticImpact('light')
    return requestAddToHomeScreen()
  }, [])

  /** "Hide" in Settings: this device never shows the card again. */
  const hide = useCallback(() => {
    write(HIDDEN_KEY)
    setHidden(true)
  }, [])

  return { status, canAdd: status === 'missed', step: addToHomeStep(status), hidden, add, hide }
}

/**
 * Opens the "Open Gasless in one tap" sheet once per device, after the user's
 * first confirmed success (value proven, Walt pattern adapted: not on first
 * launch). Pass `confirmed` = the outcome is confirmed on chain. The sheet
 * opens `delayMs` later, after the success moment has landed.
 *
 * ```tsx
 * const prompt = useAddToHomePrompt({ confirmed: status === 'confirmed' })
 * <AddToHomePrompt {...prompt} />
 * ```
 */
export function useAddToHomePrompt({ confirmed, delayMs = 1400 }: { confirmed: boolean, delayMs?: number }) {
  const { canAdd, add } = useAddToHome()
  const [open, setOpen] = useState(false)
  const shown = useRef(false)

  useEffect(() => {
    if (!confirmed || !canAdd || shown.current || read(PROMPTED_KEY))
      return
    const timer = setTimeout(() => {
      shown.current = true
      write(PROMPTED_KEY)
      setOpen(true)
    }, delayMs)
    return () => clearTimeout(timer)
  }, [confirmed, canAdd, delayMs])

  const onAdd = useCallback(() => {
    add()
    setOpen(false)
  }, [add])

  return { open, onOpenChange: setOpen, onAdd }
}
