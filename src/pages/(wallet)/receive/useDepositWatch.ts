import { useWalletStore } from '@/entities/wallet'
import { track } from '@/shared/lib/analytics'
import { useEffect, useRef, useState } from 'react'

export type DepositWatch =
  | { status: 'waiting' }
  | { status: 'received', amount: number }

/** Every 15 s while the page is open and visible; read-only balance refresh. */
const POLL_MS = 15_000

/**
 * Watches the wallet's balance of one token while Receive is open. The first
 * successful fetch is the baseline; a later fetch with more of the token is a
 * deposit. Read-only: it only refreshes balances the wallet already shows.
 */
export function useDepositWatch(address: string, token: 'USDT' | 'TRX'): DepositWatch {
  const fetchWalletBalances = useWalletStore(s => s.fetchWalletBalances)
  const [received, setReceived] = useState<{ key: string, amount: number } | null>(null)
  const baseline = useRef<number | null>(null)

  useEffect(() => {
    baseline.current = null
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const tick = async () => {
      if (stopped)
        return
      if (document.visibilityState === 'visible') {
        const ok = await fetchWalletBalances(address).catch(() => false)
        if (stopped)
          return
        const wallet = useWalletStore.getState().addresses.find(w => w.address === address)
        if (ok && wallet) {
          const now = wallet.balances[token]
          if (baseline.current === null) {
            baseline.current = now
          }
          else if (now > baseline.current) {
            // Home's own detection resets on remount; report the first deposit here too.
            if (baseline.current === 0)
              track('deposit_detected', { token })
            setReceived({ key: `${address}:${token}`, amount: now - baseline.current })
            return
          }
        }
      }
      timer = setTimeout(() => void tick(), POLL_MS)
    }
    void tick()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [address, token, fetchWalletBalances])

  // A different address or token starts over at "waiting".
  return received && received.key === `${address}:${token}`
    ? { status: 'received', amount: received.amount }
    : { status: 'waiting' }
}
