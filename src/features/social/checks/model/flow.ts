// Flow state survives the passcode screen round-trip (the page unmounts).
import { create } from 'zustand'

export type CheckStep = 'save' | 'activate' | 'fund'

export type CheckFlow
  = | { phase: 'idle' }
  /** save: key saved and verified; activate: TRX sent, waiting for the account; fund: USDT moving. */
    | { phase: 'working', step: CheckStep, amount: number }
    | { phase: 'created', link: string, amount: number, address: string, pending?: boolean }
    | { phase: 'error', message: string, address?: string, step?: CheckStep }

interface State {
  flow: CheckFlow
  set: (flow: CheckFlow) => void
}

export const useCheckFlowStore = create<State>(set => ({
  flow: { phase: 'idle' },
  set: flow => set({ flow }),
}))
