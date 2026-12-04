// One-shot prefill for the Send form (payment requests, address book, @username).
import { create } from 'zustand'

export interface TransferDraft {
  address: string
  /** Drafts older than DRAFT_TTL_MS are ignored, so a late prefill never fills a later Send. */
  createdAt: number
  amount?: number
  /** Shown as a banner on Send, e.g. the payment request note. */
  context?: { kind: 'request', requesterName: string | null, note: string | null, requestId: string }
}

export const DRAFT_TTL_MS = 60_000

export function freshDraft(draft: TransferDraft | null): TransferDraft | null {
  return draft && Date.now() - draft.createdAt < DRAFT_TTL_MS ? draft : null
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
