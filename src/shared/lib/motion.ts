/**
 * Motion spec (spec 005, skill .claude/skills/gasless-ui/motion.md).
 * Transform and opacity only, so it stays at 60 fps on low-end Android WebViews.
 * Motion is always on: the OS reduce-motion setting is ignored (owner decision
 * 2026-12-04, KEEP-LIST M11).
 */
import type { Transition } from 'motion/react'
import { flushSync } from 'react-dom'
import { navigate } from 'wouter/use-browser-location'
import { resolveBack, runBeforeBack } from './nav-stack'

/** iOS-like curve: fast start, long soft landing. */
export const EASE_IOS = [0.32, 0.72, 0, 1] as const

export const DURATION = {
  /** press feedback, toggles */
  instant: 0.1,
  /** page push/pop crossfade (default navigation, as in Telegram Wallet) */
  swap: 0.16,
  /** exits (sheets, toasts): about 0.75x the entrance, ease-in */
  exit: 0.17,
  /** small enter/exit, toasts, spoiler */
  fast: 0.18,
  /** the one slide push: Home to asset detail */
  base: 0.26,
} as const

/** Ease-in for exits. */
export const EASE_EXIT = [0.4, 0, 1, 1] as const

export const SPRING = {
  /** press scale back to rest: fast, no visible overshoot */
  press: { type: 'spring', stiffness: 700, damping: 45 },
  /** a status icon popping in (result check): one small overshoot */
  pop: { type: 'spring', stiffness: 500, damping: 22 },
  /** bottom sheets and modals */
  sheet: { type: 'spring', stiffness: 420, damping: 40, mass: 0.9 },
  /** layout moves inside a page (card expand), about 200 ms, no overshoot */
  layout: { type: 'spring', stiffness: 500, damping: 45 },
} satisfies Record<string, Transition>

/**
 * List stagger (KEEP-LIST M5): rows fade up 8 px, 30 ms apart, on the first
 * paint of the Home asset rows and history rows only (later visits render at
 * once, so the coin morph back to Home lands on a visible row).
 */
export const listStagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.03, delayChildren: 0.05 } } },
  item: {
    hidden: { opacity: 0, y: 8 },
    show: { opacity: 1, y: 0, transition: { duration: DURATION.fast, ease: EASE_IOS } },
  },
}

/**
 * Always false: animations are always on, the OS reduce-motion setting is ignored
 * (owner decision 2026-12-04, KEEP-LIST M11). Kept as the one switch every
 * animation reads, so the policy can change in one place.
 */
export function prefersReducedMotion(): boolean {
  return false
}

/** Hook form of prefersReducedMotion(), in place of motion's useReducedMotion (which reads the OS). */
export function useReducedMotion(): boolean {
  return prefersReducedMotion()
}

type Direction = 'forward' | 'back'
/** crossfade: every push/pop. slide: only Home to asset detail and back. */
type NavStyle = 'fade' | 'slide'

interface ViewTransition {
  finished: Promise<void>
  ready: Promise<void>
  updateCallbackDone: Promise<void>
}

interface ViewTransitionDocument {
  startViewTransition?: (cb: () => void | Promise<void>) => ViewTransition
}

function withViewTransition(direction: Direction, update: () => void | Promise<void>, style: NavStyle = 'fade') {
  const doc = document as unknown as ViewTransitionDocument
  if (!doc.startViewTransition || prefersReducedMotion()) {
    void update()
    return
  }
  document.documentElement.dataset.nav = direction
  document.documentElement.dataset.navStyle = style
  const vt = doc.startViewTransition(update)
  // A skipped transition (hidden tab, a second navigation) rejects these promises.
  // The route change itself still happens; only the animation is lost.
  vt.ready.catch(() => {})
  vt.updateCallbackDone.catch(() => {})
  vt.finished.catch(() => {}).finally(() => {
    delete document.documentElement.dataset.nav
    delete document.documentElement.dataset.navStyle
  })
}

/** Pages reached with the slide push; leaving them slides back. */
const SLIDE_PATHS = ['/transactions/']

/** Steps inside one flow (Send amount -> recipient) push like iOS too. */
function isSlidePath(path: string) {
  return SLIDE_PATHS.some(p => path.startsWith(p)) || /[?&]step=/.test(path)
}

/**
 * Push navigation with the View Transitions API: a 160 ms crossfade, like
 * Telegram Wallet. Home to asset detail slides instead, with the coin icon as a
 * shared element (`view-transition-name`). Falls back to an instant route
 * change where the API is missing (older iOS/Android WebViews) or motion is reduced.
 */
export function navigateForward(to: string, options?: { state?: unknown, replace?: boolean }) {
  withViewTransition('forward', () => {
    // The View Transitions API snapshots the DOM when this callback returns, so the
    // route must be committed synchronously.
    // eslint-disable-next-line react-dom/no-flush-sync
    flushSync(() => navigate(to, options))
  }, isSlidePath(to) ? 'slide' : 'fade')
}

/**
 * Runs a state change that navigates (e.g. `authenticate()`, which routes to
 * the passcode screen itself) inside the same 160 ms crossfade as
 * navigateForward. `update` must navigate synchronously.
 */
export function withPageTransition(update: () => void) {
  withViewTransition('forward', () => {
    // eslint-disable-next-line react-dom/no-flush-sync
    flushSync(update)
  })
}

/**
 * Pop navigation (Telegram BackButton, the iOS edge swipe, in-page "back")
 * inside a view transition.
 * - No fallback: the in-app Back decision (nav-stack resolveBack): a screen
 *   that owns Back (the passcode screens cancel), a flow end (Home), a pop of
 *   the in-app parent, or the synthetic parent when there is none (a deep link,
 *   a replaced way in). Never history.back() into nothing or out of the app.
 * - A pop: history.back(), and the snapshot waits for popstate (async).
 * - With a fallback (a pushState navigation, no popstate): it is committed with
 *   flushSync and the callback resolves at once, so the page never freezes for
 *   the 400 ms safety timeout.
 */
export function navigateBack(fallback?: () => void) {
  const style: NavStyle = isSlidePath(window.location.pathname + window.location.search) ? 'slide' : 'fade'
  if (fallback) {
    withViewTransition('back', () => {
      // eslint-disable-next-line react-dom/no-flush-sync
      flushSync(fallback)
    }, style)
    return
  }
  const action = resolveBack()
  if (action.kind === 'handled')
    return
  runBeforeBack(action.to)
  if (action.kind === 'replace') {
    const to = action.to
    withViewTransition('back', () => {
      // eslint-disable-next-line react-dom/no-flush-sync
      flushSync(() => navigate(to, { replace: true }))
    }, style)
    return
  }
  withViewTransition('back', () => new Promise<void>((resolve) => {
    const done = () => requestAnimationFrame(() => resolve())
    window.addEventListener('popstate', () => setTimeout(done, 0), { once: true })
    window.history.back()
    // Never leave the transition hanging if no popstate arrives.
    setTimeout(resolve, 400)
  }), style)
}

/** True where the View Transitions API exists (Chromium, Safari 18+, recent Firefox). */
export function supportsViewTransitions(): boolean {
  return typeof document !== 'undefined' && 'startViewTransition' in document
}
