import type { AxiosError, AxiosInstance } from 'axios'
import { AxiosError as AxiosErrorClass } from 'axios'
import { useSyncExternalStore } from 'react'

/**
 * initData is accepted for 24 h. Once the backend answers 401/403 UNAUTHORIZED,
 * every later call would fail the same way: stop calling (no retry loops) and
 * let the app ask the user to reopen it from the bot.
 */
let expired = false
const listeners = new Set<() => void>()

export function isSessionExpired(): boolean {
  return expired
}

export function markSessionExpired(): void {
  if (expired)
    return
  expired = true
  listeners.forEach(listener => listener())
}

/** Tests only. */
export function resetSessionExpired(): void {
  expired = false
  listeners.forEach(listener => listener())
}

export function useSessionExpired(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    isSessionExpired,
  )
}

/** A 401/403 from our backend: the auth code, or no code at all (Nest's default body). */
export function isSessionExpiredError(error: unknown): boolean {
  const response = (error as AxiosError<{ code?: unknown }> | undefined)?.response
  if (!response || (response.status !== 401 && response.status !== 403))
    return false
  const code = response.data && typeof response.data === 'object' ? response.data.code : undefined
  return code === undefined || code === 'UNAUTHORIZED'
}

export function watchSession(instance: AxiosInstance): void {
  instance.interceptors.request.use((config) => {
    if (expired)
      throw new AxiosErrorClass('Session expired', 'ERR_SESSION_EXPIRED', config)
    return config
  })
  instance.interceptors.response.use(undefined, (error: unknown) => {
    if (isSessionExpiredError(error))
      markSessionExpired()
    return Promise.reject(error)
  })
}
