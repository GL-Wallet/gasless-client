import type { TFunction } from 'i18next'
import type { TransactionItem } from '@/entities/transaction'
import { dateTimeFormat, relativeTimeFormat } from '@/shared/lib/intl'

/** Home shows at most this many history rows (GLASS-AND-LIFE F). */
export const MAX_RECENT_ROWS = 3

/** "now", "5 min ago", "2 h ago", "yesterday", then the date. */
export function relativeTime(ts: number, now: number, locale: string, t: TFunction) {
  const s = Math.round((now - ts) / 1000)
  if (s < 45)
    return t('home.recent.now', 'Just now')
  // Cached: this runs per row per render, and building an Intl formatter is the
  // expensive part (the format call itself is cheap).
  const rtf = relativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
  if (s < 3600)
    return rtf.format(-Math.round(s / 60), 'minute')
  if (s < 86_400)
    return rtf.format(-Math.round(s / 3600), 'hour')
  if (s < 7 * 86_400)
    return rtf.format(-Math.round(s / 86_400), 'day')
  return dateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(new Date(ts))
}

/** Pending first (spec F), then newest first; at most 3 rows. */
export function pinPending<T extends { tx: TransactionItem, pending: boolean }>(rows: T[], max = MAX_RECENT_ROWS): T[] {
  return [...rows].sort((a, b) => Number(b.pending) - Number(a.pending) || b.tx.timestamp - a.tx.timestamp).slice(0, max)
}
