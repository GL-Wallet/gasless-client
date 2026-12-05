import { QueryClient } from '@tanstack/react-query'
import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/net/retry'

/**
 * Queries are reads: retried with backoff on a lost connection, timeout or 5xx,
 * never on a 4xx (408/429 honour Retry-After). A query's own `retry` still wins.
 * Mutations move money or change state: never retried automatically.
 *
 * `staleTime` is global and small on purpose. A Telegram WebView flips focus and
 * visibility on many interactions (app switch, keyboard, back from another app),
 * and with the library default (`staleTime: 0`) every one of those re-fetches every
 * mounted query — a burst of requests competing with the first paint of the screen
 * the user just opened. Fresh-enough data is not re-fetched; money-critical reads
 * (fee quotes, transfer info, relay status) set their own `staleTime: 0` and are
 * unaffected, and screens that must refresh do it explicitly (`gasless:refresh`,
 * pull to refresh, their own `refetchInterval`).
 */
export const QUERY_STALE_MS = 15_000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelay,
      staleTime: QUERY_STALE_MS,
    },
    mutations: {
      retry: 0,
    },
  },
})
