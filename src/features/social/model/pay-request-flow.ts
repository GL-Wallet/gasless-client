// Paying a request survives the passcode screen (the page unmounts while the
// PIN is entered), so its state lives here, keyed by the request id.
import { create } from 'zustand'

export type PayFlow =
  | { phase: 'idle' }
  | { phase: 'paying' }
  | { phase: 'sent', txid: string, at: number }

interface State {
  flows: Record<string, PayFlow>
  set: (id: string, flow: PayFlow) => void
}

export const usePayFlowStore = create<State>(set => ({
  flows: {},
  set: (id, flow) => set(s => ({ flows: { ...s.flows, [id]: flow } })),
}))
