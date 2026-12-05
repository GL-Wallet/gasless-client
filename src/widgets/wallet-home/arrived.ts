import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { hapticNotify } from '@/shared/lib/telegram'
import { findArrival } from './arrived-model'
import { classifyTx, useExchangeAddress, useRecentActivity } from './model'

const SEEN_KEY = 'home:arrived-seen'

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[])
  }
  catch {
    return new Set()
  }
}

function markSeen(txid: string) {
  try {
    const seen = [...readSeen(), txid].slice(-100)
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(seen))
  }
  catch {}
}

// The row that just arrived, for the highlight fade in the Home list.
let arrivedId: string | null = null
const listeners = new Set<() => void>()
function setArrivedId(id: string | null) {
  arrivedId = id
  listeners.forEach(l => l())
}
export function useArrivedTxId() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => arrivedId,
  )
}

/**
 * "Money arrived" (delight pack): while Home is open and visible, a new incoming
 * transfer in the polled history plays the coin rain, the success haptic and the
 * row highlight, once per tx id (sessionStorage). Returns the rain key.
 */
export function useMoneyArrived(address: string) {
  const recent = useRecentActivity(address, 30)
  const exchangeAddress = useExchangeAddress()
  const prev = useRef<{ address: string, ids: Set<string> } | null>(null)
  const [rainKey, setRainKey] = useState<string | null>(null)

  useEffect(() => {
    const items = recent.items
    // Both histories (USDT and TRX) must be in: a half snapshot would make the
    // other token's old rows look new.
    if (!items || recent.isLoading)
      return
    const before = prev.current?.address === address ? prev.current.ids : null
    prev.current = { address, ids: new Set(items.map(tx => tx.txid)) }
    if (document.visibilityState !== 'visible')
      return
    const tx = findArrival(before, items, (t) => {
      const c = classifyTx(t, address, exchangeAddress)
      return !c.sent && !c.isExchange
    }, readSeen())
    if (!tx)
      return
    markSeen(tx.txid)
    hapticNotify('success')
    setRainKey(tx.txid)
    setArrivedId(tx.txid)
  }, [recent.items, recent.isLoading, address, exchangeAddress])

  useEffect(() => () => setArrivedId(null), [])
  return rainKey
}
