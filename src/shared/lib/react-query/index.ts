import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/net/retry'
import { QueryClient } from '@tanstack/react-query'

/**
 * Queries are reads: retried with backoff on a lost connection, timeout or 5xx,
 * never on a 4xx (408/429 honour Retry-After). A query's own `retry` still wins.
 * Mutations move money or change state: never retried automatically.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelay,
    },
    mutations: {
      retry: 0,
    },
  },
})
