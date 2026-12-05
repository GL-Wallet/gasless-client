import { useEffect, useRef, useState } from 'react'
import { useWalletStore } from '@/entities/wallet'
import { track } from '@/shared/lib/analytics'

export type DepositToken = 'USDT' | 'TRX'

export type DepositWatch
  /** `ready`: the baseline is read, so a deposit from now on is caught. */
  = | { status: 'waiting', ready: boolean }
    | { status: 'received', amount: number, token: DepositToken }

/** Every 15 s while the page is open and visible; read-only balance refresh. */
export const POLL_MS = 15_000

/**
 * Something knows a deposit may have landed (a push, the dev panel's
 * "Simulate incoming 50 USDT"): `window.dispatchEvent(new Event(DEPOSIT_HINT))`
 * makes the watch check now instead of at the next 15 s tick.
 */
export const DEPOSIT_HINT = 'gasless:deposit-hint'

/**
 * Watches the wallet's USDT and TRX while Receive is open (one TRON address
 * takes both). The first successful fetch is the baseline; a later fetch with
 * more of either is a deposit (USDT is checked first). Read-only: it only
 * refreshes balances the wallet already shows.
 */
export function useDepositWatch(address: string): DepositWatch {
  const fetchWalletBalances = useWalletStore(s => s.fetchWalletBalances)
  const [received, setReceived] = useState<{ key: string, amount: number, token: DepositToken } | null>(null)
  const baseline = useRef<Record<DepositToken, number> | null>(null)
  const [ready, setReady] = useState<string | null>(null)

  useEffect(() => {
    baseline.current = null
    let stopped = false
    let busy = false
    let again = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const tick = async () => {
      if (stopped)
        return
      if (busy) {
        again = true
        return
      }
      clearTimeout(timer)
      busy = true
      if (document.visibilityState === 'visible') {
        const ok = await fetchWalletBalances(address).catch(() => false)
        if (stopped)
          return
        const wallet = useWalletStore.getState().addresses.find(w => w.address === address)
        if (ok && wallet) {
          const now = { USDT: wallet.balances.USDT, TRX: wallet.balances.TRX }
          if (baseline.current === null) {
            baseline.current = now
            setReady(address)
          }
          else {
            const token = (['USDT', 'TRX'] as const).find(k => now[k] > baseline.current![k])
            if (token) {
              // Home's own detection resets on remount; report the first deposit here too.
              if (baseline.current[token] === 0)
                track('deposit_detected', { token })
              setReceived({ key: address, amount: now[token] - baseline.current[token], token })
              return
            }
          }
        }
      }
      busy = false
      if (again) {
        again = false
        void tick()
        return
      }
      timer = setTimeout(() => void tick(), POLL_MS)
    }
    const hint = () => void tick()
    window.addEventListener(DEPOSIT_HINT, hint)
    void tick()
    return () => {
      stopped = true
      clearTimeout(timer)
      window.removeEventListener(DEPOSIT_HINT, hint)
    }
  }, [address, fetchWalletBalances])

  // A different address starts over at "waiting".
  return received && received.key === address
    ? { status: 'received', amount: received.amount, token: received.token }
    : { status: 'waiting', ready: ready === address }
}
