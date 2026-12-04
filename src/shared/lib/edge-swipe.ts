import { beginSwipeBack } from './page-stack'

/**
 * iOS edge swipe back (owner 2026-12-04: "when I swipe from left to right it must go
 * back a page"). A touch that starts within EDGE px of the left edge and moves right
 * drags the page (page-stack.ts beginSwipeBack); released past COMMIT of the width or
 * faster than FLING px/ms it goes back through the same Back as the Telegram button,
 * otherwise it springs back. A vertical move first leaves the touch to the scroller,
 * and touches that start further in (carousels, sliders) are never taken.
 */
export const EDGE = 24
export const COMMIT = 0.35
export const FLING = 0.5
/** Movement before the gesture decides between a swipe and a scroll. */
const SLOP = 10

export interface EdgeSwipeOptions {
  /** Checked on touch start: a non-root page with Back, no sheet open. */
  enabled: () => boolean
  /** Goes back; calls `done` once the previous route rendered. False: nowhere to go. */
  onBack: (done: () => void) => boolean
  onCommit?: () => void
}

/** A dialog (Radix AlertDialog and the like) is open: the page behind must stay. */
function modalOpen() {
  return !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')
}

export function installEdgeSwipeBack({ enabled, onBack, onCommit }: EdgeSwipeOptions): () => void {
  let start: { x: number, y: number } | null = null
  let swipe: ReturnType<typeof beginSwipeBack> = null
  let samples: Array<{ x: number, t: number }> = []

  const reset = () => {
    start = null
    swipe = null
    samples = []
  }

  const onStart = (e: TouchEvent) => {
    if (swipe || e.touches.length !== 1)
      return
    const t = e.touches[0]
    if (t.clientX > EDGE || document.documentElement.dataset.sheet || modalOpen() || !enabled())
      return
    start = { x: t.clientX, y: t.clientY }
    samples = [{ x: t.clientX, t: e.timeStamp }]
  }

  const onMove = (e: TouchEvent) => {
    if (!start)
      return
    const t = e.touches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (!swipe) {
      if (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx)) {
        reset()
        return
      }
      if (dx < SLOP)
        return
      // The browser already scrolls this touch: never slide and scroll at once.
      if (!e.cancelable) {
        reset()
        return
      }
      swipe = beginSwipeBack()
      if (!swipe) {
        reset()
        return
      }
    }
    if (e.cancelable)
      e.preventDefault()
    samples.push({ x: t.clientX, t: e.timeStamp })
    if (samples.length > 6)
      samples.shift()
    swipe.move(Math.max(0, dx) / window.innerWidth)
  }

  const onEnd = (e: TouchEvent) => {
    if (!start)
      return
    const current = swipe
    if (!current) {
      reset()
      return
    }
    const t = e.changedTouches[0]
    const dx = (t?.clientX ?? samples.at(-1)!.x) - start.x
    const first = samples[0]
    const last = { x: t?.clientX ?? samples.at(-1)!.x, t: e.timeStamp }
    const velocity = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0
    const commit = e.type === 'touchend' && (dx / window.innerWidth > COMMIT || velocity > FLING)
    reset()
    if (commit) {
      onCommit?.()
      current.commit(onBack)
    }
    else {
      current.cancel()
    }
  }

  // Telegram minimised mid-drag: no touchend comes, so spring back now.
  const abandon = () => {
    const current = swipe
    reset()
    current?.cancel()
  }
  const onHidden = () => {
    if (document.visibilityState === 'hidden')
      abandon()
  }

  const opts: AddEventListenerOptions = { capture: true, passive: true }
  document.addEventListener('touchstart', onStart, opts)
  document.addEventListener('touchmove', onMove, { capture: true, passive: false })
  document.addEventListener('touchend', onEnd, opts)
  document.addEventListener('touchcancel', onEnd, opts)
  document.addEventListener('visibilitychange', onHidden)
  window.addEventListener('blur', abandon)
  return () => {
    document.removeEventListener('visibilitychange', onHidden)
    window.removeEventListener('blur', abandon)
    document.removeEventListener('touchstart', onStart, opts)
    document.removeEventListener('touchmove', onMove, { capture: true })
    document.removeEventListener('touchend', onEnd, opts)
    document.removeEventListener('touchcancel', onEnd, opts)
  }
}
