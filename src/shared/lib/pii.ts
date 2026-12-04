/**
 * Scrubs secrets and personal data from anything that leaves the device for
 * error reporting or analytics (Sentry events and breadcrumbs, PostHog props).
 * Never sent: seed phrases, private keys (64 hex), Telegram initData and the
 * Authorization header, passcodes, signed transactions.
 */

export const REDACTED = '[redacted]'

/** Keys whose value is never sent, whatever it holds. */
const SECRET_KEY = /mnemonic|seed|private_?key|privkey|secret|passcode|password|^pin$|authorization|cookie|init_?data|tgwebappdata|signature|raw_data_hex|^signed|signed_?tx|encrypted/i

// 12+ words of 3-8 letters in a row, any case, optionally numbered ("1. word 2) word"):
// a BIP-39 phrase (12/15/18/21/24 words) as typed, pasted or listed.
const SEED_WORD = String.raw`(?:\d{1,2}[.)]?\s*)?[a-z]{3,8}`
const SEED_RUN = new RegExp(String.raw`\b(?:${SEED_WORD}[\s,;]+){11,}${SEED_WORD}\b`, 'gi')
// A raw private key or any longer hex run: tx ids, 65-byte signatures, raw_data_hex.
const HEX_64 = /\b(?:0x)?[0-9a-f]{64,}\b/gi
// Telegram initData: the "tma <initData>" header, the #tgWebAppData= hash, or a raw query string.
const INIT_DATA = /(?:tma\s+|tgWebAppData=)[^\s"']+|(?:query_id|user|auth_date|hash|signature)=[^\s&"']+(?:&[^\s"']*)?/gi

export function scrubText(value: string): string {
  return value
    .replace(INIT_DATA, REDACTED)
    .replace(SEED_RUN, REDACTED)
    .replace(HEX_64, REDACTED)
}

/** Deep copy with secret keys removed and every string scrubbed. Cycles and depth are bounded. */
export function scrubValue<T>(value: T, depth = 0, seen = new WeakSet<object>()): T {
  if (typeof value === 'string')
    return scrubText(value) as T
  if (!value || typeof value !== 'object')
    return value
  if (depth > 8 || seen.has(value))
    return REDACTED as T
  seen.add(value)
  if (Array.isArray(value))
    return value.map(v => scrubValue(v, depth + 1, seen)) as T
  // Errors, Dates and class instances: keep their own enumerable fields only.
  const out: Record<string, unknown> = {}
  for (const [key, v] of Object.entries(value as Record<string, unknown>))
    out[key] = SECRET_KEY.test(key) ? REDACTED : scrubValue(v, depth + 1, seen)
  return out as T
}

interface SentryLikeException { value?: string, type?: string }
interface SentryLikeEvent {
  message?: string
  exception?: { values?: SentryLikeException[] }
  breadcrumbs?: unknown[]
  request?: { url?: string, query_string?: unknown, headers?: Record<string, string>, cookies?: unknown, data?: unknown }
  extra?: Record<string, unknown>
  contexts?: Record<string, unknown>
  user?: unknown
  tags?: Record<string, unknown>
}

function stripQuery(url: string): string {
  return scrubText(url.split(/[?#]/)[0])
}

/** Sentry `beforeSend`: the event without secrets. */
export function scrubSentryEvent<E extends SentryLikeEvent>(event: E): E {
  if (event.message)
    event.message = scrubText(event.message)
  for (const ex of event.exception?.values ?? []) {
    if (ex.value)
      ex.value = scrubText(ex.value)
  }
  if (event.request) {
    if (event.request.url)
      event.request.url = stripQuery(event.request.url)
    delete event.request.query_string
    delete event.request.cookies
    delete event.request.data
    if (event.request.headers)
      event.request.headers = scrubValue(event.request.headers)
  }
  if (event.breadcrumbs)
    event.breadcrumbs = event.breadcrumbs.map(b => scrubBreadcrumb(b as SentryLikeBreadcrumb))
  if (event.extra)
    event.extra = scrubValue(event.extra)
  if (event.contexts)
    event.contexts = scrubValue(event.contexts)
  if (event.tags)
    event.tags = scrubValue(event.tags)
  delete event.user
  return event
}

interface SentryLikeBreadcrumb { message?: string, data?: Record<string, unknown> }

/** Sentry `beforeBreadcrumb`: no query strings, bodies or secrets in breadcrumbs. */
export function scrubBreadcrumb<B extends SentryLikeBreadcrumb>(crumb: B): B {
  if (crumb.message)
    crumb.message = scrubText(crumb.message)
  if (crumb.data) {
    // Console breadcrumbs carry the raw arguments (Errors keep their message off
    // the enumerable fields): send them as scrubbed text only.
    const args = Array.isArray(crumb.data.arguments)
      ? crumb.data.arguments.map(describeArg)
      : undefined
    const data = scrubValue(crumb.data)
    if (args)
      data.arguments = args
    if (typeof data.url === 'string')
      data.url = stripQuery(data.url)
    delete data.body
    delete data.request_body
    delete data.response_body
    crumb.data = data
  }
  return crumb
}

function describeArg(arg: unknown): unknown {
  if (arg instanceof Error)
    return `${arg.name}: ${scrubText(arg.message)}`
  return scrubValue(arg)
}
