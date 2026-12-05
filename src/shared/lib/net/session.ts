import type { AxiosError, AxiosHeaders, AxiosInstance } from 'axios'
import { AxiosError as AxiosErrorClass } from 'axios'
import { useSyncExternalStore } from 'react'
import { isTelegramRuntime } from '@/shared/lib/runtime'

/**
 * initData is accepted for 24 h. Once the backend answers 401/403 UNAUTHORIZED
 * to a request that actually carried initData, every later call would fail the
 * same way: stop calling (no retry loops) and let the app ask the user to
 * reopen it from the bot.
 *
 * Only an authenticated request can expire. The plain-web build has no bot and
 * no initData, so a 403 there is a permission answer from the backend (an
 * AuthGuard-protected endpoint such as `GET /buy/config`), never an expired
 * session: see shouldMarkSessionExpired().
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

/** The auth response that means "this credential is not accepted": 401/403 with UNAUTHORIZED or no code (Nest's default body). */
function isExpiryResponse(status: number | undefined, code: unknown): boolean {
  if (status !== 401 && status !== 403)
    return false
  return code === undefined || code === 'UNAUTHORIZED'
}

interface ExpiryResponse { status?: number, code?: unknown }

function expiryOf(error: unknown): ExpiryResponse {
  const response = (error as AxiosError<{ code?: unknown }> | undefined)?.response
  const data = response?.data
  return {
    status: response?.status,
    code: data && typeof data === 'object' ? (data as { code?: unknown }).code : undefined,
  }
}

/** A 401/403 from our backend: the auth code, or no code at all (Nest's default body). */
export function isSessionExpiredError(error: unknown): boolean {
  const { status, code } = expiryOf(error)
  return isExpiryResponse(status, code)
}

/**
 * A credential a request can carry: `tma <initData>` (Telegram) or
 * `Wallet <token>` (the web session of spec 007). The web build's axios default
 * is the literal `tma ` with no initData behind it, which is not a credential.
 */
const AUTH_HEADER = /^(?:tma|wallet)\s+\S/i

export interface SessionExpirySignals {
  /** HTTP status of the failed response. */
  status?: number
  /** The backend's error code, if the body had one. */
  code?: unknown
  /** The Authorization header the failed request actually carried. */
  authorization?: string | null
  /** True inside a Telegram client (`isTelegramRuntime()`). */
  inTelegram: boolean
}

/**
 * Whether a failed response proves the session expired. It must be a 401/403
 * (UNAUTHORIZED or code-less), the request must have carried a real credential,
 * and the app must be running inside Telegram — outside it there is no bot to
 * reopen and no initData to expire, so the overlay ("Session expired — reopen
 * from the bot") would be wrong and would blank the whole app on a plain 403.
 */
export function shouldMarkSessionExpired({ status, code, authorization, inTelegram }: SessionExpirySignals): boolean {
  if (!inTelegram || !isExpiryResponse(status, code))
    return false
  return typeof authorization === 'string' && AUTH_HEADER.test(authorization.trim())
}

/** The Authorization value of the failed request (AxiosHeaders or a plain object). */
function authorizationOf(error: unknown): string | undefined {
  const headers = (error as AxiosError | undefined)?.config?.headers as
    | AxiosHeaders
    | Record<string, unknown>
    | undefined
  if (!headers)
    return undefined
  const raw = typeof (headers as AxiosHeaders).get === 'function'
    ? (headers as AxiosHeaders).get('Authorization')
    : (headers as Record<string, unknown>).Authorization ?? (headers as Record<string, unknown>).authorization
  if (Array.isArray(raw))
    return raw.join(', ')
  return typeof raw === 'string' ? raw : undefined
}

export function watchSession(instance: AxiosInstance): void {
  instance.interceptors.request.use((config) => {
    if (expired)
      throw new AxiosErrorClass('Session expired', 'ERR_SESSION_EXPIRED', config)
    return config
  })
  instance.interceptors.response.use(undefined, (error: unknown) => {
    if (shouldMarkSessionExpired({
      ...expiryOf(error),
      authorization: authorizationOf(error),
      inTelegram: isTelegramRuntime(),
    })) {
      markSessionExpired()
    }
    return Promise.reject(error)
  })
}
