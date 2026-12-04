import type { Ref, RefCallback } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import { isDesktopPlatform } from './telegram/launch'

const DIALOG = '[role="dialog"], [role="alertdialog"], [aria-modal="true"]'

/** True when a dialog that does not contain `el` is open (it owns the keyboard then). */
function coveredByDialog(el: Element, doc: Document): boolean {
  return Array.from(doc.querySelectorAll(DIALOG)).some(d => !d.contains(el))
}

/** True when focus sits nowhere useful (body / nothing / a detached node). */
function focusIsIdle(doc: Document): boolean {
  const active = doc.activeElement
  return !active || active === doc.body || active === doc.documentElement || !active.isConnected
}

/**
 * Desktop autofocus (Telegram Desktop/macOS/Web): focuses `el` now, again when
 * the webview window gains focus (Telegram Desktop mounts the app before the
 * window has focus: `document.hasFocus()` is false), and again after a sheet
 * closes and leaves the focus on <body>. Returns the cleanup.
 */
export function bindDesktopAutoFocus(el: HTMLElement, win: Window = window): () => void {
  const doc = win.document
  const focus = () => {
    if (!el.isConnected || coveredByDialog(el, doc))
      return
    if (doc.activeElement !== el)
      el.focus({ preventScroll: true })
  }
  focus()
  if (!doc.hasFocus()) {
    try {
      win.focus()
    }
    catch {}
  }
  const onWindowFocus = () => focus()
  win.addEventListener('focus', onWindowFocus)
  // A sheet closing (its portal leaves the DOM) drops the focus on <body>: take it back.
  let timer: ReturnType<typeof setTimeout> | undefined
  const observer = new MutationObserver(() => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (focusIsIdle(doc))
        focus()
    }, 60)
  })
  observer.observe(doc.body, { childList: true })
  return () => {
    win.removeEventListener('focus', onWindowFocus)
    observer.disconnect()
    clearTimeout(timer)
  }
}

/**
 * Callback ref that autofocuses its element on desktop platforms only. Mobile is
 * untouched: focusing an input there would open the OS keyboard.
 */
export function useDesktopAutoFocus<T extends HTMLElement>(enabled = true, desktop = isDesktopPlatform()): RefCallback<T> {
  const cleanup = useRef<() => void>()
  useEffect(() => () => cleanup.current?.(), [])
  return useCallback((el: T | null) => {
    cleanup.current?.()
    cleanup.current = undefined
    if (el && enabled && desktop)
      cleanup.current = bindDesktopAutoFocus(el)
  }, [enabled, desktop])
}

/** Merges refs (a forwarded ref and a callback ref). */
export function mergeRefs<T>(...refs: (Ref<T> | undefined)[]): RefCallback<T> {
  return (value) => {
    for (const ref of refs) {
      if (typeof ref === 'function')
        ref(value)
      else if (ref)
        (ref as { current: T | null }).current = value
    }
  }
}
