import { retryReads } from '@/shared/lib/net/retry'
import { useQuery } from '@tanstack/react-query'
import { fetchTransactionReceipt } from './queries'

/** How long a row keeps asking the chain while it is still pending. */
const POLL_MS = 5_000

/**
 * On-chain status, fee and block of one transaction. Polls every 5 s while it
 * is pending and stops at the first final answer. `enabled: false` skips it
 * (old rows are final; only fresh rows ask).
 */
export function useTransactionReceipt(txid: string, { enabled = true, pollUntil }: { enabled?: boolean, /** Stop polling after this time (ms epoch). */ pollUntil?: number } = {}) {
  return useQuery({
    queryKey: ['tx-receipt', txid],
    queryFn: ({ signal }) => fetchTransactionReceipt(txid, signal),
    enabled,
    staleTime: 30_000,
    retry: retryReads(1),
    refetchInterval: q => (q.state.data?.status === 'pending' && (pollUntil === undefined || Date.now() < pollUntil) ? POLL_MS : false),
  })
}
