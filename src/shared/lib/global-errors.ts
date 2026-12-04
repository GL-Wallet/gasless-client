import { track } from '@/shared/lib/analytics'
import { isAxiosError } from 'axios'

/** What analytics may know about an error: its kind, class name and machine code. Never its message. */
export function describeError(reason: unknown): { name: string, code?: string } {
  if (isAxiosError(reason)) {
    const code = (reason.response?.data as { code?: unknown } | undefined)?.code
    return { name: 'AxiosError', code: typeof code === 'string' ? code : reason.code ?? (reason.response ? `HTTP_${reason.response.status}` : undefined) }
  }
  if (reason instanceof Error) {
    const code = (reason as { code?: unknown }).code
    return { name: reason.name.slice(0, 40), code: typeof code === 'string' ? code.slice(0, 40) : undefined }
  }
  return { name: typeof reason }
}

let installed = false

/**
 * Unhandled promise rejections and uncaught errors go to product analytics as
 * `app_error` (kind, name, code only). Sentry's own global handlers report them
 * to Sentry, through the scrubbing beforeSend (see main.tsx). Nothing here
 * changes the app's behaviour: the default console report stays.
 */
export function installGlobalErrorHandlers(report: (kind: 'rejection' | 'error', reason: unknown) => void = defaultReport) {
  if (installed || typeof window === 'undefined')
    return
  installed = true
  window.addEventListener('unhandledrejection', (event) => {
    safe(() => report('rejection', event.reason))
  })
  window.addEventListener('error', (event) => {
    // Resource load errors (img/script) have no error object: not app errors.
    if (event.error === undefined && !event.message)
      return
    safe(() => report('error', event.error ?? event.message))
  })
}

function safe(fn: () => void) {
  try {
    fn()
  }
  catch {
    // Reporting must never throw from a global handler.
  }
}

function defaultReport(kind: 'rejection' | 'error', reason: unknown) {
  // Cancelled requests (react-query abort on unmount) are not errors.
  if ((reason as { name?: unknown } | null)?.name === 'AbortError' || (reason as { code?: unknown } | null)?.code === 'ERR_CANCELED')
    return
  track('app_error', { kind, ...describeError(reason) })
}
