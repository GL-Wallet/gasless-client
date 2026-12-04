import type { MouseEvent, PointerEvent } from 'react'
import { useRef } from 'react'

const HOLD_MS = 450
const SLOP_PX = 10

/**
 * Press and hold (touch or mouse), right click, or the context-menu key
 * (Shift+F10) call `onLongPress`; the click that ends a hold is swallowed.
 * Moving more than 10 px (a scroll or a swipe) cancels the hold.
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const start = useRef<{ x: number, y: number }>()
  const fired = useRef(false)

  const cancel = () => {
    clearTimeout(timer.current)
    timer.current = undefined
    start.current = undefined
  }

  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0)
        return
      fired.current = false
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = setTimeout(() => {
        fired.current = true
        cancel()
        onLongPress()
      }, HOLD_MS)
    },
    onPointerMove: (e: PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > SLOP_PX)
        cancel()
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault()
      if (fired.current)
        return
      cancel()
      fired.current = true
      onLongPress()
    },
    /** True once after a hold: the caller skips its click. */
    consumeLongPress: () => {
      const was = fired.current
      fired.current = false
      return was
    },
  }
}
