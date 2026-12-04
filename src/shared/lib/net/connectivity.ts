import type { AxiosInstance } from 'axios'
import { isAxiosError, isCancel } from 'axios'
import { useSyncExternalStore } from 'react'

/**
 * Connectivity as the app sees it: the browser's online flag, plus "the server
 * cannot be reached" (navigator.onLine stays true on a dead Wi-Fi).
 * - unreachable needs 2 network failures in a row (one parallel request that
 *   fails while another answers must not flash the banner);
 * - while unreachable, a cheap probe retries with backoff (2 s .. 30 s), so
 *   the banner's "Retrying…" is true and it clears on screens that make no
 *   API call of their own;
 * - any answer, an `online` event or coming back to the foreground clears it
 *   (the foreground re-probes at once: iOS kills requests in the background).
 */
interface State { offline: boolean, unreachable: boolean }

/** Network failures in a row before the server counts as unreachable. */
export const FAILURES_TO_UNREACHABLE = 2
export const PROBE_MIN_MS = 2_000
export const PROBE_MAX_MS = 30_000
const PROBE_TIMEOUT_MS = 8_000

let state: State = {
  offline: typeof navigator !== 'undefined' && navigator.onLine === false,
  unreachable: false,
}
const listeners = new Set<() => void>()
let failures = 0

function set(next: Partial<State>) {
  const merged = { ...state, ...next }
  if (merged.offline === state.offline && merged.unreachable === state.unreachable)
    return
  state = merged
  listeners.forEach(fn => fn())
}

export function getConnectivity(): State {
  return state
}

/** A request failed without any answer (not cancelled, not a timeout of a slow money call). */
export function isNetworkFailure(error: unknown): boolean {
  if (!isAxiosError(error) || error.response)
    return false
  // A timeout is a slow server, not a dead network; a cancel is the app's own doing.
  return error.code !== 'ECONNABORTED' && error.code !== 'ETIMEDOUT' && error.code !== 'ERR_CANCELED' && !isCancel(error)
}

// --- Probe ------------------------------------------------------------------

/** Resolves true when the server answered at all (any HTTP status), false when it could not be reached. */
type Probe = (signal: AbortSignal) => Promise<boolean>
let probe: Probe | undefined
let probeTimer: ReturnType<typeof setTimeout> | undefined
let probeAbort: AbortController | undefined
let probeDelay = PROBE_MIN_MS

/** A probe that GETs `url`: any HTTP answer means reachable. */
export function fetchProbe(url: string, fetcher: typeof fetch = (...args) => fetch(...args)): Probe {
  return async (signal) => {
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), PROBE_TIMEOUT_MS)
    const onAbort = () => timeout.abort()
    signal.addEventListener('abort', onAbort)
    try {
      await fetcher(url, { method: 'GET', cache: 'no-store', signal: timeout.signal })
      return true
    }
    catch {
      return false
    }
    finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
    }
  }
}

/** The app sets the probe once (axios.ts); without one nothing is probed. */
export function setConnectivityProbe(next: Probe | undefined) {
  probe = next
}

function stopProbing() {
  clearTimeout(probeTimer)
  probeTimer = undefined
  probeAbort?.abort()
  probeAbort = undefined
  probeDelay = PROBE_MIN_MS
}

async function runProbe() {
  probeTimer = undefined
  if (!probe)
    return
  probeAbort?.abort()
  const controller = new AbortController()
  probeAbort = controller
  const ok = await probe(controller.signal)
  if (controller.signal.aborted)
    return
  probeAbort = undefined
  if (ok) {
    reportNetworkResult(true)
    return
  }
  // A dedicated check that failed: the server is not reachable.
  failures = Math.max(failures, FAILURES_TO_UNREACHABLE)
  set({ unreachable: true })
  scheduleProbe()
}

function scheduleProbe(delay = probeDelay) {
  if (probeTimer || probeAbort || !probe)
    return
  probeTimer = setTimeout(() => void runProbe(), delay)
  probeDelay = Math.min(PROBE_MAX_MS, probeDelay * 2)
}

export function reportNetworkResult(ok: boolean) {
  if (ok) {
    failures = 0
    stopProbing()
    set({ unreachable: false })
    return
  }
  failures++
  if (failures >= FAILURES_TO_UNREACHABLE) {
    set({ unreachable: true })
    scheduleProbe()
  }
}

/** Test hook: back to the initial state. */
export function resetConnectivity() {
  stopProbing()
  failures = 0
  state = { offline: false, unreachable: false }
}

let started = false
export function startConnectivityWatch() {
  if (started || typeof window === 'undefined')
    return
  started = true
  window.addEventListener('online', () => {
    failures = 0
    stopProbing()
    set({ offline: false, unreachable: false })
  })
  window.addEventListener('offline', () => set({ offline: true }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !state.unreachable)
      return
    // Back from the background: requests killed there prove nothing. Clear,
    // then check at once.
    failures = 0
    stopProbing()
    set({ unreachable: false })
    scheduleProbe(0)
  })
}

/** Feeds request outcomes of an axios instance into the connectivity state. */
export function watchAxios(instance: AxiosInstance) {
  instance.interceptors.response.use(
    (response) => {
      reportNetworkResult(true)
      return response
    },
    (error: unknown) => {
      if (isAxiosError(error) && error.response)
        reportNetworkResult(true)
      else if (isNetworkFailure(error))
        reportNetworkResult(false)
      return Promise.reject(error)
    },
  )
}

export function useConnectivity(): State {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
    () => state,
  )
}
