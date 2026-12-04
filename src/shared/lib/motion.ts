/**
 * Motion spec (spec 005, skill .claude/skills/gasless-ui/motion.md).
 * Transform and opacity only, so it stays at 60 fps on low-end Android WebViews.
 * Everything here respects prefers-reduced-motion.
 */
import type { Transition } from 'motion/react'
import { flushSync } from 'react-dom'
import { navigate } from 'wouter/use-browser-location'

/** iOS-like curve: fast start, long soft landing. */
export const EASE_IOS = [0.32, 0.72, 0, 1] as const

export const DURATION = {
  /** press feedback, toggles */
  instant: 0.1,
  /** small enter/exit, list items */
  fast: 0.18,
  /** page push/pop, sheets */
  base: 0.32,
} as const

export const SPRING = {
  /** press scale back to rest */
  press: { type: 'spring', stiffness: 700, damping: 30 },
  /** bottom sheets and modals */
  sheet: { type: 'spring', stiffness: 420, damping: 40, mass: 0.9 },
  /** layout/shared-element moves inside a page */
  layout: { type: 'spring', stiffness: 380, damping: 36 },
} satisfies Record<string, Transition>

/** List stagger: rows fade up 8 px, 30 ms apart, capped so long lists do not drag. */
export const listStagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.03, delayChildren: 0.05 } } },
  item: {
    hidden: { opacity: 0, y: 8 },
    show: { opacity: 1, y: 0, transition: { duration: DURATION.fast, ease: EASE_IOS } },
  },
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

type Direction = 'forward' | 'back'

interface ViewTransitionDocument {
  startViewTransition?: (cb: () => void | Promise<void>) => { finished: Promise<void> }
}

function withViewTransition(direction: Direction, update: () => void | Promise<void>) {
  const doc = document as unknown as ViewTransitionDocument
  if (!doc.startViewTransition || prefersReducedMotion()) {
    void update()
    return
  }
  document.documentElement.dataset.nav = direction
  const vt = doc.startViewTransition(update)
  vt.finished.finally(() => {
    delete document.documentElement.dataset.nav
  })
}

/**
 * Push navigation with the View Transitions API (iOS push, shared coin icon via
 * `view-transition-name`). Falls back to an instant route change where the API
 * is missing (older iOS/Android WebViews) or motion is reduced.
 */
export function navigateForward(to: string, options?: { state?: unknown }) {
  withViewTransition('forward', () => {
    // The View Transitions API snapshots the DOM when this callback returns, so the
    // route must be committed synchronously.
    // eslint-disable-next-line react-dom/no-flush-sync
    flushSync(() => navigate(to, options))
  })
}

/** Pop navigation (Telegram BackButton): history.back() inside a view transition. */
export function navigateBack(fallback?: () => void) {
  withViewTransition('back', () => new Promise<void>((resolve) => {
    const done = () => requestAnimationFrame(() => resolve())
    window.addEventListener('popstate', () => setTimeout(done, 0), { once: true })
    if (fallback)
      fallback()
    else
      window.history.back()
    // Never leave the transition hanging if no popstate arrives.
    setTimeout(resolve, 400)
  }))
}
