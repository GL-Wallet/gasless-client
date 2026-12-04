/**
 * Haptics adapter (spec 005). Telegram HapticFeedback via the raw bridge event,
 * so it works with SDK v1 and survives the SDK 3 migration unchanged
 * (SDK 3 equivalent: hapticFeedback.impactOccurred / notificationOccurred).
 * No-op outside Telegram or on clients older than Bot API 6.1.
 */
import type { AnyHapticFeedbackParams } from '@telegram-apps/sdk-react'
import { postEvent } from '@telegram-apps/sdk-react'

type Impact = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
type Notification = 'success' | 'warning' | 'error'

function send(params: AnyHapticFeedbackParams) {
  try {
    postEvent('web_app_trigger_haptic_feedback', params)
  }
  catch {
    // Unsupported client or not in Telegram: haptics are optional.
  }
}

export const haptic = {
  /** Button press, row tap. */
  impact: (style: Impact = 'light') => send({ type: 'impact', impact_style: style }),
  /** Outcome of an action: sent, failed, warning. */
  notify: (type: Notification) => send({ type: 'notification', notification_type: type }),
  /** Picker, segmented control, tab change. */
  selection: () => send({ type: 'selection_change' }),
}
