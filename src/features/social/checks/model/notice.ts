// Result of a reclaim or re-share on "Your checks". The passcode screen
// replaces the page while the sweep runs, so the page that started it is gone
// when the result arrives: the result waits here and the next page shows it.
import { create } from 'zustand'

export interface ChecksNotice {
  text: string
  tone: 'success' | 'error' | 'info'
}

interface State {
  notice: ChecksNotice | null
  /** Check addresses with a reclaim running (blocks a second tap). */
  busy: string[]
  post: (notice: ChecksNotice) => void
  take: () => ChecksNotice | null
  setBusy: (address: string, busy: boolean) => void
}

export const useChecksNotice = create<State>((set, get) => ({
  notice: null,
  busy: [],
  post: notice => set({ notice }),
  take: () => {
    const { notice } = get()
    if (notice)
      set({ notice: null })
    return notice
  },
  setBusy: (address, busy) => set(s => ({ busy: busy ? [...new Set([...s.busy, address])] : s.busy.filter(a => a !== address) })),
}))
