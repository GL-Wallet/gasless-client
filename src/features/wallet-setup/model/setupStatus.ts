import { useEffect } from 'react'
import { create } from 'zustand'
import { cloudStorageService } from '@/kernel/cloud-storage'

/**
 * Per-wallet setup facts the wallet store does not keep: how the wallet got
 * here and whether its recovery phrase was confirmed. Wallets created before
 * this store existed have no entry, which means "unknown": the UI never nags
 * about them.
 */
export type WalletOrigin = 'created' | 'imported'
export type SeedBackup = 'pending' | 'done'

export interface WalletSetupEntry {
  origin: WalletOrigin
  backup?: SeedBackup
}

const STORAGE_KEY = 'wallet-setup-status'

interface State {
  loaded: boolean
  entries: Record<string, WalletSetupEntry>
}

interface Actions {
  load: () => Promise<void>
  markCreated: (address: string) => void
  markImported: (address: string) => void
  markBackupDone: (address: string) => void
  /** Sign-out: forget every entry (storage was wiped) and read again next time. */
  reset: () => void
}

let loading: Promise<void> | null = null

export const useWalletSetupStatus = create<State & Actions>((set, get) => ({
  loaded: false,
  entries: {},

  load() {
    if (get().loaded)
      return Promise.resolve()
    loading ??= cloudStorageService
      .getStrict<Record<string, WalletSetupEntry>>(STORAGE_KEY)
      .then(
        (stored) => {
          // Entries written before the load finished win over stored ones.
          set(state => ({
            loaded: true,
            entries: { ...(stored ?? {}), ...state.entries },
          }))
        },
        (error: unknown) => {
          // Couldn't read (not the same as "nothing stored"): stay unloaded so nothing
          // is saved over the real entries, and let the next load() try again.
          console.error('Failed to read wallet setup status:', error)
          loading = null
        },
      )
    return loading
  },

  reset() {
    loading = null
    set({ loaded: false, entries: {} })
  },

  markCreated(address) {
    void get().load()
    set(state => ({
      entries: {
        ...state.entries,
        [address]: { origin: 'created', backup: 'pending' },
      },
    }))
  },

  markImported(address) {
    // The user typed the phrase in, so they already hold a copy.
    void get().load()
    set(state => ({
      entries: { ...state.entries, [address]: { origin: 'imported' } },
    }))
  },

  markBackupDone(address) {
    void get().load()
    set(state => ({
      entries: {
        ...state.entries,
        [address]: {
          origin: state.entries[address]?.origin ?? 'created',
          backup: 'done',
        },
      },
    }))
  },
}))

// Persist only after the stored copy was merged in, so an early write never
// replaces entries of other wallets.
useWalletSetupStatus.subscribe((state, prev) => {
  if (!state.loaded)
    return
  if (prev.loaded && state.entries === prev.entries)
    return
  void cloudStorageService.set(STORAGE_KEY, state.entries)
})

export function useWalletSetupEntry(address: string | undefined) {
  const load = useWalletSetupStatus(s => s.load)
  const entry = useWalletSetupStatus(s =>
    address ? s.entries[address] : undefined,
  )
  const loaded = useWalletSetupStatus(s => s.loaded)

  useEffect(() => {
    void load()
  }, [load])

  return { entry, loaded }
}
