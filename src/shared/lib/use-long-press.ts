import type { PointerEvent as ReactPointerEvent } from 'react'
import { useCallback, useEffect, useRef } from 'react'

export const LONG_PRESS_MS = 450
/** Finger travel that means "scrolling", not "pressing". */
export const LONG_PRESS_SLOP_PX = 8

/**
 * Long-press for list rows: fires after 450 ms of a still press, cancels on a
 * move over 8 px (a scroll) or on release. The click that follows a long-press
 * is swallowed, so a normal tap still opens the row and a long one does not.
 */
export function useLongPress(onLongPress: () => void, { ms = LONG_PRESS_MS, slop = LONG_PRESS_SLOP_PX } = {}) {
  const timer = useRef<number>()
  const start = useRef<{ x: number, y: number } | null>(null)
  const fired = useRef(false)
  const cb = useRef(onLongPress)
  cb.current = onLongPress

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    start.current = null
  }, [])
  useEffect(() => cancel, [cancel])

  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0)
        return
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        fired.current = true
        start.current = null
        cb.current()
      }, ms)
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const s = start.current
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > slop)
        cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClickCapture: (e: { preventDefault: () => void, stopPropagation: () => void }) => {
      if (fired.current) {
        fired.current = false
        e.preventDefault()
        e.stopPropagation()
      }
    },
  }
}
