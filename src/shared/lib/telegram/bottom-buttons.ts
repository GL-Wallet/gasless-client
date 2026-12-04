import { createContext, createElement, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

/*
 * Bottom actions (owner, Walt ref-01/07/15/19/29): the screen's CTAs are our own
 * in-page pills, never Telegram's native MainButton/SecondaryButton (its shape is
 * drawn by Telegram and cannot be a pill). This module keeps the old hook API as
 * a thin adapter: useMainButton / useSecondaryButton register their params in a
 * store, and <BottomActions /> (shared/ui/bottom-actions) draws them. Inside a
 * FloatingSheet the hooks register in the sheet's own scope, so the sheet draws
 * the action inside itself. The native buttons stay hidden (init.ts).
 */

export interface BottomButtonParams {
  text: string
  onClick: () => void
  /** Default true. A disabled button ignores taps (drawn as a neutral grey pill). */
  enabled?: boolean
  /** Shows the spinner inside the pill and ignores taps. */
  loading?: boolean
  /** Default true. */
  visible?: boolean
  /** @deprecated Native-button only; ignored by the in-page pills. */
  shine?: boolean
  /** @deprecated Native-button only: the secondary pill always sits under the primary. */
  position?: 'left' | 'right' | 'top' | 'bottom'
  /** Tap haptic. Default 'light'; 'medium' for commits such as Confirm and send. */
  haptic?: 'light' | 'medium'
}

export type BottomSlot = 'main' | 'secondary'
type Entry = { owner: string, params: BottomButtonParams } | null

/** One set of bottom actions: the page's, or one sheet's. */
export class BottomButtonsStore {
  private entries: Record<BottomSlot, Entry> = { main: null, secondary: null }
  private listeners = new Set<() => void>()
  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => {
      this.listeners.delete(l)
    }
  }

  get = (slot: BottomSlot): BottomButtonParams | null => {
    const e = this.entries[slot]
    return e && e.params.visible !== false ? e.params : null
  }

  set(slot: BottomSlot, owner: string, params: BottomButtonParams | null) {
    const cur = this.entries[slot]
    if (!params) {
      if (!cur || cur.owner !== owner)
        return
      this.entries = { ...this.entries, [slot]: null }
    }
    else {
      this.entries = { ...this.entries, [slot]: { owner, params } }
    }
    this.listeners.forEach(l => l())
  }
}

export const pageBottomButtons = new BottomButtonsStore()
const ScopeContext = createContext<BottomButtonsStore>(pageBottomButtons)

/** Routes the bottom-button hooks of `children` into `store` (a sheet's own actions). */
export function BottomButtonsScope({ store, children }: { store: BottomButtonsStore, children: React.ReactNode }) {
  return createElement(ScopeContext.Provider, { value: store }, children)
}

/** A per-sheet store, stable for the component's life. */
export function useBottomButtonsStore(): BottomButtonsStore {
  return useState(() => new BottomButtonsStore())[0]
}

/** The params a store currently shows for a slot. */
export function useBottomSlot(store: BottomButtonsStore, slot: BottomSlot): BottomButtonParams | null {
  return useSyncExternalStore(store.subscribe, () => store.get(slot), () => null)
}

/*
 * Sheets step over the page's bottom actions (GLASS-AND-LIFE G.5): while a
 * FloatingSheet is open the page bar hides, and it comes back unchanged.
 */
let suppressors = 0
const suppressListeners = new Set<() => void>()
function emitSuppress() {
  suppressListeners.forEach(l => l())
}
/** Hides the page's bottom actions while `active`. */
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
export function useBottomButtonsSuppressed(): boolean {
  return useSyncExternalStore(
    (l) => {
      suppressListeners.add(l)
      return () => {
        suppressListeners.delete(l)
      }
    },
    () => suppressors > 0,
    () => false,
  )
}

function useBottomButton(slot: BottomSlot, params: BottomButtonParams | null): boolean {
  const store = useContext(ScopeContext)
  const owner = useId()
  const latest = useRef(params)
  latest.current = params

  const text = params?.text
  const visible = !!params && params.visible !== false
  const enabled = params?.enabled !== false
  const loading = !!params?.loading
  const haptic = params?.haptic

  useLayoutEffect(() => {
    store.set(slot, owner, visible
      ? { text: text ?? '', enabled, loading, haptic, onClick: () => latest.current?.onClick() }
      : null)
  }, [store, slot, owner, visible, text, enabled, loading, haptic])

  useLayoutEffect(() => () => store.set(slot, owner, null), [store, slot, owner])

  // Always "in use": screens hide their legacy in-page fallback buttons.
  return true
}

/** The primary action of a screen, drawn as the 56 pt pill of <BottomActions />. */
export function useMainButton(params: BottomButtonParams | null): boolean {
  return useBottomButton('main', params)
}

/** A secondary action, the tinted pill under the primary. */
export function useSecondaryButton(params: BottomButtonParams | null): boolean {
  return useBottomButton('secondary', params)
}

/** True while the page's bottom actions are on screen. The tab bar hides then. */
export function useBottomButtonsVisible(): boolean {
  const main = useBottomSlot(pageBottomButtons, 'main')
  const secondary = useBottomSlot(pageBottomButtons, 'secondary')
  const suppressed = useBottomButtonsSuppressed()
  return !suppressed && (!!main || !!secondary)
}
