/**
 * iOS navigation-stack transitions without View Transitions (owner 2026-12-04: "make it
 * like on iPhone, where it moves from one side to the other"; perf: no full-page GPU
 * snapshots). The page lives in `#stage` (index.html), a fixed layer around the `#root`
 * scroller; fixed bars inside the page keep their place while the stage moves.
 *
 * The leaving page is a static DOM copy (the "ghost": cloneNode of #root's content at
 * its scroll offset, inert, no React), so the new page renders once, in place, and both
 * layers animate with transform/opacity on the compositor:
 * - push: the new page slides in from the right (100% -> 0) with a soft left-edge
 *   shadow; the old one drifts to -30% and dims to 10% black (.nav-dim). 350 ms, iOS curve.
 * - pop: the exact reverse (the old page on top slides out to the right).
 * - fade (tab switches, flow restarts): the old page fades out over the new, 150 ms.
 * A navigation during a running transition finishes it at once.
 */

export const STACK_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
export const PUSH_MS = 350
export const FADE_MS = 150

export type StackKind = 'push' | 'pop' | 'fade'

let running: (() => void) | null = null

/**
 * True from a pop's history.back() until the router rendered the popstate, and while an
 * edge swipe is in progress. A second navigation in that window would snapshot the old
 * page again and step history once too often: Back is ignored, other navigations wait.
 */
let pendingUpdate = false
let swipeActive = false
let queued: Array<() => void> = []

/** A Back now would land one page too far (a pop or a swipe is under way). */
export function isNavigationLocked() {
  return pendingUpdate || swipeActive
}

function settlePending() {
  pendingUpdate = false
  const next = queued
  queued = []
  for (const run of next)
    run()
}

/**
 * Copies of the pages under the current one (the push's leaving pages), newest last,
 * for the edge swipe: the finger uncovers the previous page as it was. Capped.
 */
const under: HTMLElement[] = []
const MAX_UNDER = 4
function keepUnder(ghost: HTMLElement) {
  ghost.classList.remove('nav-ghost--over', 'nav-ghost--pop')
  under.push(ghost)
  if (under.length > MAX_UNDER)
    under.shift()
}

function stageEl() {
  return document.getElementById('stage')
}

/** Finishes a running transition (a second tap, a fast Back). */
export function finishStackTransition() {
  running?.()
}

/** Keeps a copy of the current page for the edge swipe (the View Transition push). */
export function rememberPage() {
  const ghost = snapshot()
  if (ghost)
    keepUnder(ghost)
}

/** The page underneath was reached another way (the View Transition pop). */
export function forgetPage() {
  under.pop()
}

/**
 * A static copy of the page as it is on screen: #root's content shifted by its scroll
 * offset. Inner horizontal/vertical scroll positions are copied too (carousels).
 */
function snapshot(): HTMLElement | null {
  const root = document.getElementById('root')
  if (!root || !root.firstElementChild)
    return null
  const ghost = document.createElement('div')
  ghost.className = 'nav-ghost'
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  const inner = document.createElement('div')
  inner.className = 'nav-ghost__inner'
  inner.style.marginTop = `${-root.scrollTop}px`
  const scrolled: Array<[Element, number, number]> = []
  for (const child of Array.from(root.children)) {
    const copy = child.cloneNode(true) as Element
    // Pair originals and copies (same tree shape) for scroll offsets and canvas pixels.
    const a = [child, ...child.querySelectorAll('*')]
    const b = [copy, ...copy.querySelectorAll('*')]
    for (let i = 0; i < a.length; i++) {
      if (a[i].scrollLeft || a[i].scrollTop)
        scrolled.push([b[i], a[i].scrollLeft, a[i].scrollTop])
      if (a[i] instanceof HTMLCanvasElement)
        copyCanvas(a[i] as HTMLCanvasElement, b[i] as HTMLCanvasElement)
    }
    inner.appendChild(copy)
  }
  // No duplicate ids (labels, anchors), no view-transition names, no revoked blob frames.
  // SVG ids stay: gradients and masks reference them with url(#id); the page's own come
  // first in the document, the copy's take over once the page has gone.
  for (const el of inner.querySelectorAll('[id]')) {
    if (!el.closest('svg'))
      el.removeAttribute('id')
  }
  // The copy is no tab bar: selectors and the sheet rule ([data-tabbar]) mean the live one.
  for (const el of inner.querySelectorAll('[data-tabbar]'))
    el.removeAttribute('data-tabbar')
  for (const el of inner.querySelectorAll<HTMLElement>('[style*="view-transition-name"]'))
    el.style.removeProperty('view-transition-name')
  for (const img of inner.querySelectorAll<HTMLImageElement>('img[src^="blob:"]')) {
    // Keep the box (no layout shift in the copy), drop the frame that may be revoked.
    img.style.visibility = 'hidden'
    img.removeAttribute('src')
  }
  ghost.appendChild(inner)
  ghost.__scrolled = scrolled
  return ghost
}

function copyCanvas(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  if (!from.width || !from.height)
    return
  try {
    to.getContext('2d')?.drawImage(from, 0, 0)
  }
  catch {}
}

declare global {
  interface HTMLElement {
    __scrolled?: Array<[Element, number, number]>
  }
}

function mount(ghost: HTMLElement, over: boolean) {
  ghost.classList.toggle('nav-ghost--over', over)
  document.body.appendChild(ghost)
  for (const [el, left, top] of ghost.__scrolled ?? []) {
    el.scrollLeft = left
    el.scrollTop = top
  }
}

function overlay(className: string) {
  const el = document.createElement('div')
  el.className = className
  el.setAttribute('aria-hidden', 'true')
  return el
}

function play(animations: Animation[], cleanup: () => void) {
  let done = false
  const finish = () => {
    if (done)
      return
    done = true
    running = null
    for (const a of animations) {
      try {
        a.cancel()
      }
      catch {}
    }
    cleanup()
  }
  running = () => {
    for (const a of animations) {
      try {
        a.finish()
      }
      catch {}
    }
    finish()
  }
  void Promise.all(animations.map(a => a.finished)).then(finish, finish)
}

/**
 * Runs `update` (it renders the next page; for a pop it may resolve after popstate) inside
 * a stack transition. Falls back to a plain update without the DOM or WAAPI.
 */
export function stackTransition(kind: StackKind, update: () => void | Promise<void>) {
  if (isNavigationLocked()) {
    queued.push(() => stackTransition(kind, update))
    return
  }
  finishStackTransition()
  const stage = stageEl()
  const ghost = stage && typeof stage.animate === 'function' ? snapshot() : null
  if (!stage || !ghost) {
    void update()
    return
  }
  // The ghost covers the stage at once (identical pixels) for pops and fades, so the
  // page never flashes while the next one renders; a push slides over it.
  mount(ghost, kind !== 'push')
  ghost.classList.toggle('nav-ghost--pop', kind === 'pop')
  const timing = (ms: number): KeyframeAnimationOptions => ({ duration: ms, easing: STACK_EASE, fill: 'both' })

  const start = () => {
    if (kind === 'fade') {
      // A tab switch or a flow restart: a new stack.
      under.length = 0
      play([ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out', fill: 'both' })], () => ghost.remove())
      return
    }
    stage.classList.add('nav-stage--moving')
    if (kind === 'push') {
      const dim = overlay('nav-dim')
      ghost.appendChild(dim)
      play([
        stage.animate([{ transform: 'translate3d(100%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }], timing(PUSH_MS)),
        ghost.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(-30%, 0, 0)' }], timing(PUSH_MS)),
        dim.animate([{ opacity: 0 }, { opacity: 1 }], timing(PUSH_MS)),
      ], () => {
        dim.remove()
        ghost.remove()
        stage.classList.remove('nav-stage--moving')
        keepUnder(ghost)
      })
      return
    }
    // Back on the page underneath: its kept copy is spent.
    under.pop()
    const dim = overlay('nav-dim nav-dim--stage')
    document.body.appendChild(dim)
    play([
      ghost.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(100%, 0, 0)' }], timing(PUSH_MS)),
      stage.animate([{ transform: 'translate3d(-30%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }], timing(PUSH_MS)),
      dim.animate([{ opacity: 1 }, { opacity: 0 }], timing(PUSH_MS)),
    ], () => {
      ghost.remove()
      dim.remove()
      stage.classList.remove('nav-stage--moving')
    })
  }

  let result: void | Promise<void>
  try {
    result = update()
  }
  catch (error) {
    ghost.remove()
    throw error
  }
  if (result instanceof Promise) {
    pendingUpdate = true
    void result.then(() => {
      start()
      settlePending()
    }, () => {
      ghost.remove()
      settlePending()
    })
  }
  else {
    start()
  }
}

export interface SwipeBack {
  /** 0 (at rest) .. 1 (the page fully off to the right). */
  move: (progress: number) => void
  /** Springs back to rest. */
  cancel: () => void
  /**
   * Finishes the slide, then `navigate(done)` renders the previous route and must call
   * `done` once it has (or return false when there is nowhere to go).
   */
  commit: (navigate: (done: () => void) => boolean) => void
}

/**
 * The interactive pop (edge swipe): the page follows the finger, the previous page's
 * kept copy (or the plain page colour) is uncovered underneath with the same -30% drift
 * and dim as a pop. Null when the stage is missing.
 */
export function beginSwipeBack(): SwipeBack | null {
  if (isNavigationLocked())
    return null
  finishStackTransition()
  const stage = stageEl()
  if (!stage || typeof stage.animate !== 'function')
    return null
  swipeActive = true
  const below = under.at(-1) ?? overlay('nav-ghost')
  mount(below, false)
  const dim = overlay('nav-dim')
  below.appendChild(dim)
  stage.classList.add('nav-stage--moving')
  let p = 0
  const frame = (v: number) => ({
    stage: `translate3d(${(v * 100).toFixed(3)}%, 0, 0)`,
    below: `translate3d(${(-30 * (1 - v)).toFixed(3)}%, 0, 0)`,
    dim: String(1 - v),
  })
  const set = (v: number) => {
    const f = frame(v)
    stage.style.transform = f.stage
    below.style.transform = f.below
    dim.style.opacity = f.dim
  }
  const cleanup = () => {
    stage.style.transform = ''
    stage.classList.remove('nav-stage--moving')
    below.style.transform = ''
    dim.remove()
    below.remove()
    swipeActive = false
    settlePending()
  }
  const settle = (to: number, then: () => void) => {
    const from = frame(p)
    const end = frame(to)
    const opts: KeyframeAnimationOptions = { duration: Math.max(120, PUSH_MS * Math.abs(to - p)), easing: STACK_EASE, fill: 'forwards' }
    const anims = [
      stage.animate([{ transform: from.stage }, { transform: end.stage }], opts),
      below.animate([{ transform: from.below }, { transform: end.below }], opts),
      dim.animate([{ opacity: from.dim }, { opacity: end.dim }], opts),
    ]
    play(anims, () => {
      p = to
      set(to)
      then()
    })
  }
  set(0)
  return {
    move(progress) {
      p = Math.min(1, Math.max(0, progress))
      set(p)
    },
    cancel() {
      settle(0, cleanup)
    },
    commit(navigate) {
      settle(1, () => {
        let finished = false
        const done = () => {
          if (finished)
            return
          finished = true
          if (under.at(-1) === below)
            under.pop()
          cleanup()
        }
        // The swipe's own Back may pass the lock.
        swipeActive = false
        const went = navigate(done)
        swipeActive = !finished
        if (!went)
          done()
        // Never leave the page off screen if the route does not answer.
        setTimeout(done, 800)
      })
    },
  }
}
