// Paying a request survives the passcode screen (the page unmounts while the
// PIN is entered), so its state lives here, keyed by the request id.
import { create } from 'zustand'

export type PayFlow
  = | { phase: 'idle' }
    | { phase: 'paying' }
  /** `amount`: what was paid (an open request has no amount of its own). */
    | { phase: 'sent', txid: string, at: number, amount?: number }

interface State {
  flows: Record<string, PayFlow>
  /** Open requests: the amount the payer typed, by request id (survives the passcode remount). */
  chosen: Record<string, number>
  set: (id: string, flow: PayFlow) => void
  choose: (id: string, amount: number | null) => void
}

export const usePayFlowStore = create<State>(set => ({
  flows: {},
  chosen: {},
  set: (id, flow) => set(s => ({ flows: { ...s.flows, [id]: flow } })),
  choose: (id, amount) => set((s) => {
    const chosen = { ...s.chosen }
    if (amount === null)
      delete chosen[id]
    else
      chosen[id] = amount
    return { chosen }
  }),
}))
