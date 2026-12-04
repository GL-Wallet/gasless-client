import { isAxiosError } from 'axios'

/**
 * Normalised view of any error the app can show to a user.
 * See docs/specs/002-sprint1-trust-and-first-success.md (error system).
 */
export interface AppErrorInfo {
  /** Short machine code, e.g. NETWORK, TIMEOUT, HTTP_400, or a backend `code`. */
  code: string
  /** Human-readable message from the backend, if it sent one. Not translated. */
  serverMessage?: string
  /** HTTP status, if the error came from an HTTP response. */
  status?: number
  /** Id the user can give to support: backend operationId / request id, or a local id. */
  operationId: string
  /** True when the request may have reached the server and had an effect (timeout, 5xx, lost connection). */
  outcomeUnknown: boolean
}

function localId(): string {
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function pickMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object')
    return typeof data === 'string' && data.length < 300 && !data.startsWith('<') ? data : undefined
  const message = (data as Record<string, unknown>).message
  if (Array.isArray(message))
    return message.filter(m => typeof m === 'string').join('; ') || undefined
  return typeof message === 'string' ? message : undefined
}

export function getErrorInfo(error: unknown): AppErrorInfo {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    const status = error.response?.status
    const headerId = error.response?.headers?.['x-request-id'] ?? error.response?.headers?.['x-operation-id']
    const operationId = (typeof data?.operationId === 'string' && data.operationId)
      || (typeof headerId === 'string' && headerId)
      || localId()

    if (!error.response) {
      const timeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      return { code: timeout ? 'TIMEOUT' : 'NETWORK', operationId, outcomeUnknown: true }
    }
    const backendCode = typeof data?.code === 'string' ? data.code : undefined
    return {
      code: backendCode ?? `HTTP_${status}`,
      serverMessage: pickMessage(data),
      status,
      operationId,
      outcomeUnknown: status !== undefined && status >= 500,
    }
  }
  // Signing errors (spec 007): the wallet refused, altered the tx, timed out...
  // Raised before anything is sent, so the outcome is known.
  const walletCode = (error as { code?: unknown } | null)?.code
  if (error instanceof Error && typeof walletCode === 'string' && walletCode.startsWith('WALLET_')) {
    return { code: walletCode, serverMessage: error.message.slice(0, 300), operationId: localId(), outcomeUnknown: false }
  }
  if (error instanceof Error) {
    return { code: 'CLIENT', serverMessage: error.message.slice(0, 300), operationId: localId(), outcomeUnknown: false }
  }
  return { code: 'UNKNOWN', operationId: localId(), outcomeUnknown: false }
}
