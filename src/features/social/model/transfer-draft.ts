// One-shot prefill for the Send form (payment requests, address book, @username).
import { create } from 'zustand'

export interface TransferDraft {
  address: string
  amount?: number
  /** Shown as a banner on Send, e.g. the payment request note. */
  context?: { kind: 'request', requesterName: string | null, note: string | null, requestId: string }
}

interface State {
  draft: TransferDraft | null
  setDraft: (draft: TransferDraft | null) => void
  consume: () => TransferDraft | null
}

export const useTransferDraftStore = create<State>((set, get) => ({
  draft: null,
  setDraft: draft => set({ draft }),
  consume: () => {
    const { draft } = get()
    set({ draft: null })
    return draft
  },
}))
