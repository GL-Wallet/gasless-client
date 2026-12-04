import { closingBehavior, miniApp } from '@tma.js/sdk-react'
import { safe } from './safe'

/**
 * Closing confirmation while money is in flight.
 *
 * Reference-counted and module-scoped (not tied to a component): the transfer
 * flow navigates to the in-progress screen while the send is still awaited, so
 * the form component unmounts before the send settles.
 *
 * Usage: `const release = holdClosingConfirmation(); try { ... } finally { release() }`
 */
let holders = 0

export function holdClosingConfirmation(): () => void {
  holders += 1
  if (holders === 1)
    safe('closing confirmation on', () => closingBehavior.enableConfirmation())

  let released = false
  return () => {
    if (released)
      return
    released = true
    holders = Math.max(0, holders - 1)
    if (holders === 0)
      safe('closing confirmation off', () => closingBehavior.disableConfirmation())
  }
}

/** Closes the Mini App; outside Telegram (or if closing fails) reloads the page. */
export function closeApp(): void {
  let closed = false
  safe('miniApp.close', () => {
    if (miniApp.close.isAvailable()) {
      miniApp.close()
      closed = true
    }
  })
  if (!closed)
    window.location.reload()
}
