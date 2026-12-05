import type { ComponentType } from 'react'
import { lazy } from 'react'

/**
 * A new deploy renames the hashed chunk files. A Mini App left open across the
 * deploy (Telegram keeps the webview alive) then fails to load a lazy screen,
 * and the user sees the crash page (owner 2026-12-04: "Receive your first USDT"
 * showed "Something went wrong"). On such a failure we reload once, which picks
 * up the new index.html and its chunk names. A guard in sessionStorage stops a
 * reload loop when the chunk is really missing.
 */
const RELOAD_KEY = 'gasless-chunk-reload-at'
const LOOP_WINDOW_MS = 30_000

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  return /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed|error loading dynamically imported/i.test(message)
}

/** Reloads the page once per 30 s. Returns false when it already did (a real failure: let the error show). */
export function reloadForNewDeploy(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < LOOP_WINDOW_MS)
      return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  }
  catch {}
  window.location.reload()
  return true
}

/** React.lazy that reloads the app when the chunk is gone after a deploy. */
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() => load().catch((error: unknown) => {
    if (isChunkLoadError(error) && reloadForNewDeploy())
      return new Promise<{ default: T }>(() => {}) // the reload replaces the page
    throw error
  }))
}

/**
 * Loads the chunks the user can reach in one tap (the screens behind the tab bar)
 * while the screen is idle, so the download, parse and module evaluation of a
 * tapped route happen before the tap instead of inside it (docs/perf: a cold lazy
 * chunk cost 96-115 ms in the tab-switch budget). Returns a cancel function.
 */
export function prefetchOnIdle(loaders: (() => Promise<unknown>)[]): () => void {
  const run = () => {
    for (const load of loaders) {
      // A failed warm-up is not an error: the route's own lazyWithReload retries it on tap.
      void load().catch(() => {})
    }
  }
  const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  const id = idle ? idle(run, { timeout: 2500 }) : window.setTimeout(run, 1200)
  return () => {
    const cancel = (window as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
    if (idle && cancel)
      cancel(id)
    else
      window.clearTimeout(id)
  }
}

/** Vite's own signal for a failed modulepreload / dynamic import. */
export function installChunkReload() {
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewDeploy())
      event.preventDefault()
  })
}
