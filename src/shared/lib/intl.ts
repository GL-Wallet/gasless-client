/**
 * Cached `Intl` formatters.
 *
 * `new Intl.NumberFormat(locale, options)` resolves a locale chain and a pattern on
 * every construction: measured 40-200 µs each on a 4x-throttled phone (Chromium),
 * and the history rows used to build several per row per render (amount, USD value,
 * time, aria-label). The locale never changes inside a session and the options are a
 * handful of constants, so one formatter per (locale, options) is enough.
 *
 * Keys are `locale|JSON.stringify(options)`: the call sites pass literal options, so
 * the key count stays in the dozens. Read-only after creation (Intl formatters are
 * stateless when `format` is used without `formatToParts` state).
 */
const numberFormats = new Map<string, Intl.NumberFormat>()
const dateTimeFormats = new Map<string, Intl.DateTimeFormat>()
const relativeTimeFormats = new Map<string, Intl.RelativeTimeFormat>()

function cacheKey(locale: string | undefined, options: object) {
  return `${locale ?? ''}|${JSON.stringify(options)}`
}

function cached<T>(store: Map<string, T>, locale: string | undefined, options: object, make: () => T): T {
  const key = cacheKey(locale, options)
  const hit = store.get(key)
  if (hit)
    return hit
  const made = make()
  store.set(key, made)
  return made
}

export function numberFormat(locale: string | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  return cached(numberFormats, locale, options, () => new Intl.NumberFormat(locale, options))
}

export function dateTimeFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return cached(dateTimeFormats, locale, options, () => new Intl.DateTimeFormat(locale, options))
}

export function relativeTimeFormat(locale: string | undefined, options: Intl.RelativeTimeFormatOptions): Intl.RelativeTimeFormat {
  return cached(relativeTimeFormats, locale, options, () => new Intl.RelativeTimeFormat(locale, options))
}
