/**
 * Motion spec (spec 005, skill .claude/skills/gasless-ui/motion.md).
 * Transform and opacity only, so it stays at 60 fps on low-end Android WebViews.
 * Motion is always on: the OS reduce-motion setting is ignored (owner decision
 * 2026-12-04, KEEP-LIST M11).
 */
import type { Transition } from 'motion/react'
import type { StackKind } from './page-stack'
import { flushSync } from 'react-dom'
import { navigate } from 'wouter/use-browser-location'
import { canGoBack, parentOf, resolveBack, runBeforeBack } from './nav-stack'
import { finishStackTransition, forgetPage, isNavigationLocked, rememberPage, stackTransition } from './page-stack'

/** iOS-like curve: fast start, long soft landing. */
export const EASE_IOS = [0.32, 0.72, 0, 1] as const

export const DURATION = {
  /** press feedback, toggles */
  instant: 0.1,
  /** a step change dips out: the old step is gone before the new one fades in (passcode steps, word check) */
  dipOut: 0.09,
  /** the other half of dipOut: the new step fades in, the page crossfade's 150 ms (globals.css) */
  dipIn: 0.15,
  /** page push/pop crossfade (default navigation, as in Telegram Wallet) */
  swap: 0.16,
  /** exits (sheets, toasts): about 0.75x the entrance, ease-in */
  exit: 0.17,
  /** small enter/exit, toasts, spoiler */
  fast: 0.18,
  /** the one slide push: Home to asset detail */
  base: 0.26,
} as const

/**
 * First-run sequence (welcome, wallet setup, finish setup, note stack): entrances here
 * are slower and 40-60 ms apart, because the first screen is the brand moment, not a
 * navigation. These are the timings those screens shipped with, kept in one place so no
 * screen carries its own literal. List rows on those screens use `DURATION.base`.
 */
export const ONBOARDING = {
  /** the hero block: the setup-choice sticker and title */
  hero: 0.32,
  /** the welcome copy rows (title, subtitle, trust line), 40 ms apart */
  copy: 0.4,
  /** the welcome action row, arriving last */
  action: 0.45,
  /** a note card leaving the stack */
  note: 0.32,
  /** the dim layer behind the note cards, settling as a card moves back */
  dim: 0.3,
  /** the "open in one tap" promo rows rising into place (AddToHome) */
  rise: 0.35,
  /** the "you're done" pill under the completed seed phrase */
  done: 0.3,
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
 * List stagger: items fade in 30 ms apart where a screen still opts in (checks,
 * batch). No vertical rise (owner 2026-12-04: no jump > motion). The Home asset rows
 * and history rows no longer stagger at all (KEEP-LIST M5: "reads as a jump").
 */
export const listStagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.03, delayChildren: 0.05 } } },
  item: {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { duration: DURATION.fast, ease: EASE_IOS } },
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

interface ViewTransition {
  finished: Promise<void>
  ready: Promise<void>
  updateCallbackDone: Promise<void>
}

interface ViewTransitionDocument {
  startViewTransition?: (cb: () => void | Promise<void>) => ViewTransition
}

/**
 * Home <-> asset page: the one route that keeps the View Transitions API, so the coin
 * icon morphs (KEEP M1) while the page slides like the rest of the stack (globals.css).
 */
const MORPH_PATHS = ['/transactions/']
function isMorphPath(path: string) {
  return MORPH_PATHS.some(p => path.startsWith(p))
}

/** Set by the edge swipe: the gesture already moved the pages; just render, then call it. */
let interactiveDone: (() => void) | null = null

/**
 * Every route change: an iOS stack push/pop or a crossfade (shared/lib/page-stack.ts,
 * transform/opacity only, no snapshots), or the view transition for the M1 morph.
 */
function transition(kind: StackKind, update: () => void | Promise<void>, morph = false) {
  if (interactiveDone) {
    const done = interactiveDone
    interactiveDone = null
    const result = update()
    if (result instanceof Promise)
      void result.then(done, done)
    else
      done()
    return
  }
  const doc = document as unknown as ViewTransitionDocument
  if (prefersReducedMotion()) {
    void update()
    return
  }
  if (!morph || !doc.startViewTransition) {
    stackTransition(kind, update)
    return
  }
  finishStackTransition()
  // Keep the edge swipe's page copies in step with the stack.
  if (kind === 'pop')
    forgetPage()
  else
    rememberPage()
  document.documentElement.dataset.nav = kind === 'pop' ? 'back' : 'forward'
  document.documentElement.dataset.navStyle = 'slide'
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

/**
 * Push navigation (KEEP M2): the next page slides in from the right over the current
 * one (iOS, 350 ms). Home -> asset page also morphs the coin icon (M1).
 */
export function navigateForward(to: string, options?: { state?: unknown, replace?: boolean }) {
  transition('push', () => {
    // The route renders synchronously, so the push starts on the next frame.
    // eslint-disable-next-line react-dom/no-flush-sync
    flushSync(() => navigate(to, options))
  }, isMorphPath(to))
}

/**
 * Runs a state change that navigates (e.g. `authenticate()`, which routes to the
 * passcode screen itself) inside a 150 ms crossfade. `update` must navigate synchronously.
 */
export function withPageTransition(update: () => void) {
  transition('fade', () => {
    // eslint-disable-next-line react-dom/no-flush-sync
    flushSync(update)
  })
}

/**
 * Pop navigation (Telegram BackButton, edge swipe): the reverse of the push.
 * - No fallback: history.back(); the leaving page's copy covers the screen until the
 *   router's popstate render, then slides out. With no in-app entry to go back
 *   to (a deep link, a replaced way in; U13), the synthetic parent instead:
 *   never history.back() into nothing or out of the app.
 * - With a fallback (a pushState navigation, no popstate): committed with flushSync.
 */
export function navigateBack(fallback?: () => void) {
  const morph = isMorphPath(window.location.pathname)
  if (!fallback && !canGoBack()) {
    const to = parentOf(window.location.pathname)
    runBeforeBack(to)
    fallback = () => navigate(to, { replace: true })
  }
  if (fallback) {
    transition('pop', () => {
      // eslint-disable-next-line react-dom/no-flush-sync
      flushSync(fallback)
    }, morph)
    return
  }
  transition('pop', () => new Promise<void>((resolve) => {
    // Resolve right after the router's popstate render (React flushes the sync update
    // before the next task). Never wait for a frame here: rendering is paused while a
    // view transition's update callback runs, so a requestAnimationFrame only fired at
    // the 400 ms safety timeout and froze every Back for ~0.4 s (perf, docs/perf).
    window.addEventListener('popstate', () => setTimeout(resolve, 0), { once: true })
    window.history.back()
    // Never leave the transition hanging if no popstate arrives.
    setTimeout(resolve, 400)
  }), morph)
}

/**
 * The user's Back (Telegram BackButton, edge swipe), decided in one place
 * (nav-stack resolveBack, KEEP-LIST U13): a screen that owns Back (the
 * passcode screens cancel authenticate(); a screen saving keys holds it), a
 * flow end (Home), the page that opened this one (a `path` in history.state
 * or the in-app stack), else the synthetic parent. Never `history.length`
 * (1 in the Telegram webview, never grown by replace).
 */
export function goBack(): boolean {
  // A pop or an edge swipe is under way: a second Back would step history twice.
  if (isNavigationLocked())
    return true
  const action = resolveBack()
  if (action.kind === 'handled') {
    // The screen navigated (or held) by itself: an edge swipe ends here.
    const done = interactiveDone
    interactiveDone = null
    done?.()
    return true
  }
  runBeforeBack(action.to)
  if (action.kind === 'pop') {
    navigateBack()
    return true
  }
  const to = action.to
  navigateBack(() => navigate(to, { replace: true }))
  return true
}

/** Edge swipe commit: the pages are already in place; `done` runs once the route rendered. */
export function goBackInteractive(done: () => void): boolean {
  interactiveDone = done
  const went = goBack()
  if (!went)
    interactiveDone = null
  return went
}

/** True where the View Transitions API exists (Chromium, Safari 18+, recent Firefox). */
export function supportsViewTransitions(): boolean {
  return typeof document !== 'undefined' && 'startViewTransition' in document
}
