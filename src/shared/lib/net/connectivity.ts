import type { AxiosInstance } from 'axios'
import { isAxiosError, isCancel } from 'axios'
import { useSyncExternalStore } from 'react'

/**
 * Connectivity as the app sees it: the browser's online flag, plus "the last
 * request could not reach the server" (navigator.onLine stays true on a dead
 * Wi-Fi). Cleared by the next answer from the server or an `online` event.
 */
interface State { offline: boolean, unreachable: boolean }

let state: State = {
  offline: typeof navigator !== 'undefined' && navigator.onLine === false,
  unreachable: false,
}
const listeners = new Set<() => void>()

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

export function reportNetworkResult(ok: boolean) {
  set({ unreachable: !ok })
}

let started = false
export function startConnectivityWatch() {
  if (started || typeof window === 'undefined')
    return
  started = true
  window.addEventListener('online', () => set({ offline: false, unreachable: false }))
  window.addEventListener('offline', () => set({ offline: true }))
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
