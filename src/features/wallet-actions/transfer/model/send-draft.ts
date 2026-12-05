import { create } from 'zustand'

/**
 * The Send draft: what the user has entered so far. Module-scoped (zustand) so
 * it survives the remounts the flow forces: the step change, and the passcode
 * screen (authenticate() replaces the route and comes back to /wallet-transfer).
 * Cleared when the flow ends (outcome reported) or the user leaves Send.
 */
export interface SendDraft {
  token: 'USDT' | 'TRX'
  /** Canonical amount string ("1234.5"), see model/amount.ts. */
  amount: string
  /** MAX was tapped and nothing typed since: the amount follows the live maximum. */
  isMax: boolean
  /** Raw recipient field (address or @username while typing). */
  input: string
  /** Contact name shown with the address (address book label, quick-send label). */
  label?: string
  /** Set when the address came from an @username lookup ("Use" tapped). */
  username?: string
}

export interface State extends SendDraft {
  set: (patch: Partial<SendDraft>) => void
  reset: (patch?: Partial<SendDraft>) => void
}

const EMPTY: SendDraft = { token: 'USDT', amount: '', isMax: false, input: '' }

export const useSendDraft = create<State>(set => ({
  ...EMPTY,
  set: patch => set(patch),
  reset: patch => set({ ...EMPTY, label: undefined, username: undefined, ...patch }),
}))
