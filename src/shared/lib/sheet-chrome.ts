import { useSyncExternalStore } from 'react'

/**
 * The app chrome that steps aside for a floating sheet, mirrored to React.
 * FloatingSheet owns the lifecycle (it also writes `html[data-sheet]`, which CSS
 * reads); this store lets components that are not under the sheet (the tab bar)
 * react in the same commit: inert/aria-hidden while it is away, and a transition
 * back only after the close spring has ended.
 *
 * - "open": a sheet is open.
 * - "closing": no sheet is open, but its close spring is still running (CLOSE_MS).
 * - "none": no sheet; the chrome is home.
 */
export type SheetChrome = 'none' | 'open' | 'closing'

let chrome: SheetChrome = 'none'
const listeners = new Set<() => void>()

export function setSheetChrome(next: SheetChrome) {
  if (chrome === next)
    return
  chrome = next
  listeners.forEach(l => l())
}

export function useSheetChrome(): SheetChrome {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => chrome,
  )
}
