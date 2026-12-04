import { hapticFeedback } from '@tma.js/sdk-react'
import { safe } from './safe'

type Impact = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
type Notification = 'success' | 'error' | 'warning'

/** Tap feedback for primary actions. No-op where haptics are unsupported. */
export function hapticImpact(style: Impact = 'light') {
  safe('haptic impact', () => hapticFeedback.impactOccurred(style))
}

/** Result feedback: success after a sent transfer, error after a failure. */
export function hapticNotify(type: Notification) {
  safe('haptic notification', () => hapticFeedback.notificationOccurred(type))
}

export function hapticSelection() {
  safe('haptic selection', () => hapticFeedback.selectionChanged())
}
