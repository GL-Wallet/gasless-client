// A payment request that arrived with the launch link (startapp=pay_<id>).
// Home shows it as a banner; "Pay" opens the pay sheet (a TGUI Modal on Home).
// `sheetId` lives here, not in component state, because the passcode screen
// replaces Home for a moment: when Home comes back, the sheet opens again.
import type { PaymentRequest } from './api'
import { create } from 'zustand'

interface State {
  request: PaymentRequest | null
  sheetId: string | null
  /** The pay sheet shows the receipt (title "Receipt") instead of the payment. */
  receipt: boolean
  show: (request: PaymentRequest) => void
  dismiss: () => void
  openSheet: (id: string) => void
  closeSheet: () => void
  setReceipt: (open: boolean) => void
}

export const useIncomingRequestStore = create<State>(set => ({
  request: null,
  sheetId: null,
  receipt: false,
  show: request => set({ request }),
  dismiss: () => set({ request: null }),
  openSheet: id => set({ sheetId: id, receipt: false }),
  closeSheet: () => set({ sheetId: null, receipt: false }),
  setReceipt: receipt => set({ receipt }),
}))
