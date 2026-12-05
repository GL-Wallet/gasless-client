import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios'

/** Reads and other quick calls: long enough for a slow mobile network, short enough not to hang a screen. */
export const READ_TIMEOUT_MS = 20_000
/**
 * Money calls (relay transfer, exchange, batch, reward claim, social pay): the
 * server can take ~125 s (docs/guides/client-transfer-contract.md, rule 3: >= 130 s).
 * A client timeout here means "outcome unknown", never "failed".
 */
export const MONEY_TIMEOUT_MS = 150_000
/** TronGrid v1 / full-node reads. */
export const TRONGRID_TIMEOUT_MS = 15_000
/** TronWeb (builds, constant calls, broadcast). Same as TronWeb's own default, made explicit. */
export const TRONWEB_TIMEOUT_MS = 30_000

// POST paths (relative to /api) that move money. Paying a social request goes
// through /transfer too. Matched on the path only.
const MONEY_PATHS = [
  /^\/?transfer(?:\/|$)/,
  /^\/?exchange\/?$/,
  /^\/?batch(?:\/|$)/,
  /^\/?referral\/claim(?:\/|$)/,
]

function pathOf(url: string | undefined, baseURL?: string): string {
  if (!url)
    return ''
  let path = url
  try {
    path = new URL(url, 'http://x').pathname
  }
  catch {}
  if (baseURL && /^https?:/.test(url)) {
    try {
      const base = new URL(baseURL).pathname.replace(/\/$/, '')
      if (base && path.startsWith(base))
        path = path.slice(base.length)
    }
    catch {}
  }
  return path.replace(/^\/api(?=\/)/, '')
}

/** Timeout for one API request, by method and path. */
export function requestTimeoutFor(method: string | undefined, url: string | undefined, baseURL?: string): number {
  if ((method ?? 'get').toLowerCase() !== 'post')
    return READ_TIMEOUT_MS
  const path = pathOf(url, baseURL)
  return MONEY_PATHS.some(re => re.test(path)) ? MONEY_TIMEOUT_MS : READ_TIMEOUT_MS
}

/** Sets a timeout on every request that does not choose its own. */
export function installTimeouts(instance: AxiosInstance) {
  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (!config.timeout)
      config.timeout = requestTimeoutFor(config.method, config.url, config.baseURL)
    return config
  })
}
