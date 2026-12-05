/**
 * The one gate the player reads before it fetches a sticker animation (spec
 * design-system: the first frame paints at once, the animation loads only when
 * the sticker is on screen, the Mini App is visible and motion is allowed).
 */
export function mayAnimate({ inView, visible, reducedMotion, done }: {
  /** The sticker is in the viewport. */
  inView: boolean
  /** The Mini App is in the foreground (document.visibilityState === 'visible'). */
  visible: boolean
  /** Motion is not allowed (shared/lib/motion prefersReducedMotion). */
  reducedMotion: boolean
  /** A 'once' loop has already played. */
  done: boolean
}): boolean {
  return inView && visible && !reducedMotion && !done
}
