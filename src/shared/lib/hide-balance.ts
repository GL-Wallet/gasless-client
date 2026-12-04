import { useSyncExternalStore } from 'react'

/**
 * "Hide balance" (Telegram Wallet pattern): one device-wide switch, read before
 * first paint so the real number never flashes.
 */
const KEY = 'ui.hideBalance'
const listeners = new Set<() => void>()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  }
  catch {
    return false
  }
}

let hidden = read()

export function setBalanceHidden(value: boolean) {
  hidden = value
  try {
    localStorage.setItem(KEY, value ? '1' : '0')
  }
  catch {}
  listeners.forEach(l => l())
}

export function useBalanceHidden(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => hidden,
  )
}
