import { create } from 'zustand'
// Client-side address book: saved labels live in Telegram CloudStorage
// (synced across the user's devices, never sent to our backend). Recent
// recipients are merged from this list and the on-chain USDT history.
import { cloudStorageService } from '@/kernel/cloud-storage'

export const ADDRESS_BOOK_KEY = 'address_book_v1'
// CloudStorage values are limited to 4096 chars.
const MAX_ENTRIES = 30
const MAX_SERIALIZED = 3800
export const MAX_LABEL = 24

export interface AddressBookEntry {
  address: string
  label?: string
  username?: string
  lastUsedAt?: number
}

interface State {
  entries: AddressBookEntry[]
  loaded: boolean
  load: () => Promise<void>
  saveLabel: (address: string, label: string) => Promise<void>
  remove: (address: string) => Promise<void>
  touch: (address: string, username?: string) => Promise<void>
}

function sanitizeLabel(label: string) {
  // eslint-disable-next-line no-control-regex
  return label.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, MAX_LABEL)
}

/** Keep labelled entries first, then most recent; drop the oldest unlabelled. */
export function trimEntries(entries: AddressBookEntry[]): AddressBookEntry[] {
  const sorted = [...entries]
    .sort((a, b) => Number(!!b.label) - Number(!!a.label) || (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
    .slice(0, MAX_ENTRIES)
  while (sorted.length && JSON.stringify(sorted).length > MAX_SERIALIZED)
    sorted.pop()
  return sorted
}

export const useAddressBookStore = create<State>((set, get) => {
  const persist = async (entries: AddressBookEntry[]) => {
    const trimmed = trimEntries(entries)
    set({ entries: trimmed })
    await cloudStorageService.set(ADDRESS_BOOK_KEY, trimmed)
  }
  const upsert = (address: string, patch: Partial<AddressBookEntry>) => {
    const entries = get().entries
    const existing = entries.find(e => e.address === address)
    return existing
      ? entries.map(e => (e.address === address ? { ...e, ...patch } : e))
      : [...entries, { address, ...patch }]
  }

  return {
    entries: [],
    loaded: false,
    async load() {
      const stored = await cloudStorageService.get<AddressBookEntry[]>(ADDRESS_BOOK_KEY)
      set({ entries: Array.isArray(stored) ? stored : [], loaded: true })
    },
    async saveLabel(address, label) {
      const clean = sanitizeLabel(label)
      await persist(upsert(address, { label: clean || undefined }))
    },
    async remove(address) {
      await persist(get().entries.filter(e => e.address !== address))
    },
    async touch(address, username) {
      await persist(upsert(address, { lastUsedAt: Date.now(), ...(username && { username }) }))
    },
  }
})

export interface RecentRecipient {
  address: string
  label?: string
  username?: string
  lastUsedAt: number
  /** USDT of the latest outgoing transfer to this address (history only). */
  lastAmount?: number
}

/** Saved entries + outgoing history, de-duplicated, newest first. */
export function mergeRecipients(
  saved: AddressBookEntry[],
  history: { to: string, from: string, timestamp: number, amount: number }[],
  ownAddress: string,
  limit = 6,
): RecentRecipient[] {
  const map = new Map<string, RecentRecipient>()
  for (const tx of history) {
    // amount > 0: zero-value transferFrom "address poisoning" shows up as an
    // outgoing tx to a look-alike address; never offer it as a recipient.
    if (tx.from !== ownAddress || tx.to === ownAddress || !(tx.amount > 0))
      continue
    const prev = map.get(tx.to)
    if (!prev || prev.lastUsedAt < tx.timestamp)
      map.set(tx.to, { address: tx.to, lastUsedAt: tx.timestamp, lastAmount: tx.amount })
  }
  for (const e of saved) {
    const prev = map.get(e.address)
    map.set(e.address, {
      address: e.address,
      label: e.label,
      username: e.username,
      lastUsedAt: Math.max(prev?.lastUsedAt ?? 0, e.lastUsedAt ?? 0),
      lastAmount: prev?.lastAmount,
    })
  }
  return [...map.values()]
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, limit)
}
