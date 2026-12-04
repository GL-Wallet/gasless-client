import type { OnChainStatus } from '@/entities/transaction'
import { fetchTransactionStatus } from '@/entities/transaction'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

const POLL_EVERY_MS = 3_000
const POLL_FOR_MS = 3 * 60_000

/** Polls the full node every 3 s for up to 3 min until the transaction is in a block. */
export function useChainStatus(txid: string): OnChainStatus {
  const [startedAt] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['tx-status', txid],
    queryFn: () => fetchTransactionStatus(txid),
    retry: 2,
    refetchInterval: (q) => {
      if (q.state.data && q.state.data !== 'pending')
        return false
      return Date.now() - startedAt < POLL_FOR_MS ? POLL_EVERY_MS : false
    },
  })
  return query.data ?? 'pending'
}
