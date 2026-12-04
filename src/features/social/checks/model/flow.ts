// Flow state survives the passcode screen round-trip (the page unmounts).
import { create } from 'zustand'

export type CheckFlow =
  | { phase: 'idle' }
  | { phase: 'working', step: string }
  | { phase: 'created', link: string, amount: number, address: string, pending?: boolean }
  | { phase: 'error', message: string, address?: string }

interface State {
  flow: CheckFlow
  set: (flow: CheckFlow) => void
}

export const useCheckFlowStore = create<State>(set => ({
  flow: { phase: 'idle' },
  set: flow => set({ flow }),
}))
