import type { CreateWallet, Wallet } from './types'
import type { Rekey } from './vault'

import { produce } from 'immer'
import { create } from 'zustand'
import { cloudStorageService } from '@/kernel/cloud-storage'

import { isExternalKind } from '@/kernel/signer/types'
import { clearWebSession, getWebSession } from '@/kernel/web-auth'
import { CONNECTED_WALLETS_STORAGE_KEY, WALLET_ARCHIVE_PREFIX, WALLET_NAME_MAX, WALLET_STORAGE_KEY } from '../constants'
import { connectedContainerSchema, legacyContainerSchema, walletSchema } from './schema'
import { isExternalWallet, isMnemonicWallet } from './types'
import { getPrivateKeyAsync } from './utils'

/**
 * Outside Telegram nothing may hold a mnemonic (spec 007): storage there is
 * the browser's localStorage. Applied on load and on every save.
 */
function storable(state: State): State {
  if (cloudStorageService.isTelegram)
    return state
  const addresses = state.addresses.filter(w => isExternalWallet(w) && !w.encryptedMnemonic)
  if (addresses.length === state.addresses.length)
    return state
  return { addresses, activeIndex: Math.min(state.activeIndex, Math.max(addresses.length - 1, 0)) }
}

interface State {
  activeIndex: number
  addresses: Wallet[]
}

interface Actions {
  loadWallets: () => Promise<void>
  setActiveWallet: (index: number) => void
  addNewWallet: (data: CreateWallet) => Promise<void>
  /**
   * Replaces the encrypted phrase of the listed in-app wallets (passcode
   * change, recovery). The wallet list is written to storage first and the
   * write is awaited; a failed write throws and nothing changes in the app.
   * Every replaced blob is archived first (readWalletArchive).
   */
  rekeyWallets: (updates: Rekey[]) => Promise<void>
  updateWalletDetails: (data: Partial<Wallet>) => void
  removeWallet: (walletIndex: number) => Promise<void>
  /** Renames the wallet at `index` (spec 015). Empty names are ignored. */
  renameWallet: (index: number, name: string) => void
  /** Moves a wallet in the list; the active wallet stays the same wallet (spec 015). */
  moveWallet: (from: number, to: number) => void
  /**
   * Undo of removeWallet (spec 015): puts the same entry back at `index`.
   * A connected wallet's session was already ended; the next send reconnects.
   */
  restoreWallet: (wallet: Wallet, index: number, makeActive: boolean) => void
  /** Resolves true only when balances of `address` were fetched and stored. */
  fetchWalletBalances: (address: string) => Promise<boolean>
  getNextWalletName: () => string
  resetStore: () => void
}

const initialState: State = {
  activeIndex: 0,
  addresses: [],
}

// Persistence state, see the storage layout below the store.
let persistReady = false
// Storage writes run one after another, in order (see rekeyWallets): a write
// starts at once when none is pending, else after the pending ones.
let writeQueue: Promise<unknown> = Promise.resolve()
let pendingWrites = 0
function enqueueWrite<T>(job: () => Promise<T>): Promise<T> {
  const run = pendingWrites === 0 ? job() : writeQueue.then(job, job)
  pendingWrites++
  writeQueue = run.then(() => {}, () => {}).finally(() => {
    pendingWrites--
  })
  return run
}
let keptLegacy: unknown[] = []
let keptConnected: unknown[] = []

export const useWalletStore = create<State & Actions>((set, get) => ({
  ...initialState,

  async loadWallets() {
    persistReady = false
    let loaded: LoadedWallets
    try {
      loaded = await readStoredWallets()
    }
    catch (error) {
      // Could not read storage: show nothing and never write, so a transient
      // CloudStorage error cannot overwrite the stored wallets with []. The
      // error goes on to the startup loader, which offers Retry instead of
      // showing an existing user the onboarding.
      console.error('Failed to load wallets; storage writes are disabled for this session', (error as Error | null)?.name ?? 'Error')
      set(initialState)
      throw error
    }
    keptLegacy = loaded.keptLegacy
    keptConnected = loaded.keptConnected
    set(storable({ addresses: loaded.addresses, activeIndex: loaded.activeIndex }))
    persistReady = true
  },

  async addNewWallet(data) {
    const kind = data.kind ?? 'mnemonic'
    if (kind === 'mnemonic') {
      if (!data.encryptedMnemonic)
        throw new Error('A mnemonic wallet needs an encrypted mnemonic')
      if (!cloudStorageService.isTelegram)
        throw new Error('Mnemonic wallets are available only inside Telegram')
    }
    else if (!isExternalKind(kind) || data.encryptedMnemonic) {
      throw new Error('A connected wallet must not carry a mnemonic')
    }

    // One address is one wallet: connecting an external wallet again just selects it,
    // and an in-app phrase that derives an address already in the list selects that
    // entry instead of adding a second copy (a fixed dev mnemonic does exactly that).
    const existing = get().addresses.findIndex(w => w.address === data.address && w.kind === kind)
    if (existing >= 0) {
      set(
        produce((draft) => {
          if (kind !== 'mnemonic')
            Object.assign(draft.addresses[existing], { wcWalletId: data.wcWalletId, peerName: data.peerName })
          draft.activeIndex = existing
        }),
      )
      return
    }

    const push = produce<State>((draft) => {
      const name = data.name ?? get().getNextWalletName()
      draft.addresses.push({ ...data, kind, name, balances: { TRX: 0, USDT: 0 } } as Wallet)
      draft.activeIndex = draft.addresses.length - 1
    })

    if (kind === 'mnemonic') {
      // An in-app wallet exists only once its encrypted phrase is stored: a
      // strict write first (a failure throws and nothing is added or shown).
      if (!persistReady)
        throw new Error('Wallet storage was not read; refusing to write')
      await enqueueWrite(async () => {
        // Wallets another device stored meanwhile are kept, never written over.
        const extra = await storedOnlyWallets(get().addresses)
        const next = push({ ...get(), addresses: [...get().addresses, ...extra] })
        await cloudStorageService.backend.setItem(WALLET_STORAGE_KEY, JSON.stringify(legacyPayload(next)))
        set(next)
      })
      return
    }
    set(push)
  },

  async rekeyWallets(updates) {
    if (!updates.length)
      return
    if (!persistReady)
      throw new Error('Wallet storage was not read; refusing to write')
    const byAddress = new Map(updates.map(u => [u.address, u]))
    const apply = (addresses: Wallet[]) => addresses.map((w) => {
      const u = isMnemonicWallet(w) ? byAddress.get(w.address) : undefined
      return u ? { ...w, encryptedMnemonic: u.encryptedMnemonic } : w
    })
    // Queued behind any pending write (none can land after it with older
    // blobs), built from the list as it is when it runs (a wallet added
    // meanwhile stays). Every step is strict: a failure throws, and nothing
    // after it is written.
    await enqueueWrite(async () => {
      // Wallets another device stored meanwhile are kept, never written over.
      const stored = await readStoredList(get().addresses)
      const extra = stored.extra
      const current = { ...get(), addresses: [...get().addresses, ...extra] }
      for (const address of byAddress.keys()) {
        const inMemory = current.addresses.filter(w => isMnemonicWallet(w) && w.address === address).map(w => w.encryptedMnemonic!)
        if (!inMemory.length)
          throw new Error('A wallet to re-encrypt is not in the list')
        // The stored blob too: another device may have re-encrypted it meanwhile.
        const blobs = [...(stored.blobs.get(address) ?? []), ...inMemory]
        if (!blobs.length)
          throw new Error('A wallet to re-encrypt is not in the list')
        // 1. Every blob being replaced goes to the wallet's archive first.
        await archiveBlobs(address, blobs)
      }
      const newerStored = new Map<string, string>()
      // Wallets outside the plan: the list below is written from memory, so a
      // stored blob another device changed meanwhile is archived first too.
      for (const [address, storedBlobs] of stored.blobs) {
        if (byAddress.has(address))
          continue
        const inMemory = new Set(current.addresses.filter(w => isMnemonicWallet(w) && w.address === address).map(w => w.encryptedMnemonic!))
        const replaced = storedBlobs.filter(b => !inMemory.has(b))
        if (replaced.length) {
          await archiveBlobs(address, replaced)
          // The stored one is newer (another device wrote it after this
          // session read the list): it is kept in the list, not rolled back.
          if (storedBlobs.length === 1)
            newerStored.set(address, storedBlobs[0])
        }
      }
      // 2. The list with the new blobs (one key: all in-app wallets at once).
      // The list as it is now (edits made while archiving included).
      const now = get()
      const keepNewer = (list: Wallet[]) => list.map((w) => {
        const blob = isMnemonicWallet(w) ? newerStored.get(w.address) : undefined
        return blob ? { ...w, encryptedMnemonic: blob } : w
      })
      const addresses = keepNewer(apply([...now.addresses, ...extra.filter(e => !now.addresses.some(w => w.address === e.address && w.kind === e.kind))]))
      await cloudStorageService.backend.setItem(WALLET_STORAGE_KEY, JSON.stringify(legacyPayload({ activeIndex: now.activeIndex, addresses })))
      set(state => ({ ...state, addresses: keepNewer(apply([...state.addresses, ...extra.filter(e => !state.addresses.some(w => w.address === e.address && w.kind === e.kind))])) }))
    })
  },

  updateWalletDetails(data) {
    set(
      produce((draft) => {
        const activeWallet = draft.addresses[draft.activeIndex]
        if (activeWallet) {
          Object.assign(activeWallet, data)
        }
      }),
    )
  },

  async removeWallet(walletIndex: number) {
    const removed = get().addresses[walletIndex]
    // A connected wallet: also end its session (WalletConnect pairing).
    if (isExternalWallet(removed)) {
      const sameKindLeft = get().addresses.some((w, i) => i !== walletIndex && w.kind === removed.kind)
      if (!sameKindLeft && isExternalKind(removed.kind)) {
        // The signer (and the @tronweb3 adapters behind it) is a lazy chunk.
        void import('@/kernel/signer/adapters')
          .then(m => m.disconnectWallet(removed.kind))
          .catch((error: unknown) => {
            console.warn('[wallet] Could not end the wallet session', (error as Error | null)?.name ?? 'Error')
          })
      }
      // Its web sign-in must not outlive it (spec 007).
      if (getWebSession()?.address === removed.address)
        clearWebSession()
    }
    set(
      produce((draft) => {
        if (walletIndex < 0 || walletIndex >= draft.addresses.length)
          return
        draft.addresses.splice(walletIndex, 1)
        // Keep the same wallet active; removing the active one selects its neighbour.
        if (walletIndex < draft.activeIndex)
          draft.activeIndex -= 1
        draft.activeIndex = Math.min(draft.activeIndex, Math.max(draft.addresses.length - 1, 0))
      }),
    )
  },

  renameWallet(index, name) {
    const trimmed = name.trim().slice(0, WALLET_NAME_MAX)
    if (!trimmed)
      return
    set(
      produce((draft) => {
        if (draft.addresses[index])
          draft.addresses[index].name = trimmed
      }),
    )
  },

  moveWallet(from, to) {
    const { addresses } = get()
    if (from === to || from < 0 || to < 0 || from >= addresses.length || to >= addresses.length)
      return
    set(
      produce((draft) => {
        const active = draft.addresses[draft.activeIndex]
        const [moved] = draft.addresses.splice(from, 1)
        draft.addresses.splice(to, 0, moved)
        draft.activeIndex = Math.max(draft.addresses.indexOf(active), 0)
      }),
    )
  },

  restoreWallet(wallet, index, makeActive) {
    // Never twice: the same address and kind may have been added again meanwhile.
    if (get().addresses.some(w => w.address === wallet.address && w.kind === wallet.kind))
      return
    set(
      produce((draft) => {
        const at = Math.min(Math.max(index, 0), draft.addresses.length)
        const active = draft.addresses[draft.activeIndex]
        draft.addresses.splice(at, 0, wallet)
        draft.activeIndex = makeActive ? at : Math.max(draft.addresses.indexOf(active), 0)
      }),
    )
  },

  async fetchWalletBalances(address) {
    // Look up the wallet that was asked for, not the active one: it may have changed meanwhile.
    const target = get().addresses.find(w => w.address === address)
    if (!target)
      return false
    // TronWeb is loaded on demand (kernel/tron/lazy): the unlock screen never
    // pays for its 223 KB, and this first read after unlock is what loads it.
    let balances
    if (isMnemonicWallet(target)) {
      // Unchanged for the in-app wallet: needs the unlocked key.
      const privateKey = await getPrivateKeyAsync()
      if (!privateKey)
        return false
      balances = await (await import('@/kernel/tron')).tronService.fetchBalances(address, privateKey)
    }
    else {
      // A connected wallet: balances are public, no key involved.
      balances = await (await import('@/kernel/tron')).tronService.fetchBalances(address)
    }
    if (!balances)
      return false

    // Write to the wallet that was asked for: the active wallet may have changed meanwhile.
    const index = get().addresses.findIndex(w => w.address === address)
    if (index === -1)
      return false
    set(
      produce<State>((draft) => {
        draft.addresses[index].balances = balances
      }),
    )
    return true
  },

  setActiveWallet(index: number) {
    set(state => ({ ...state, activeIndex: index }))
  },

  getNextWalletName() {
    const { addresses } = get()
    return `Wallet ${addresses.length + 1}`
  },

  resetStore() {
    keptLegacy = []
    keptConnected = []
    set(initialState)
  },
}))

/**
 * Storage layout (spec 007):
 * - WALLET_STORAGE_KEY keeps the pre-007 format: `{ activeIndex, addresses }`
 *   with mnemonic wallets only (no `kind`), so an older app can still read it.
 *   Its activeIndex points into that list.
 * - CONNECTED_WALLETS_STORAGE_KEY: `{ active: {address, kind}, addresses }`
 *   with connected wallets, plus which wallet (of either list) is active.
 * Entries are parsed one by one; entries this version does not understand
 * are kept as they were and written back untouched.
 */

interface LoadedWallets extends State {
  keptLegacy: unknown[]
  keptConnected: unknown[]
}

function parseEntries(raw: unknown[], accept: (w: Wallet) => boolean) {
  const wallets: Wallet[] = []
  const kept: unknown[] = []
  for (const entry of raw) {
    const parsed = walletSchema.safeParse(entry)
    if (parsed.success && accept(parsed.data as Wallet))
      wallets.push(parsed.data as Wallet)
    else
      kept.push(entry)
  }
  return { wallets, kept }
}

/**
 * The stored wallet list was read but is damaged (not JSON, or not the
 * expected shape). Unlike a read error, a retry cannot fix it; the value is
 * never overwritten (it may hold the only copy of an encrypted phrase).
 */
export class WalletDataCorruptError extends Error {
  readonly code = 'WALLET_DATA_CORRUPT'
  constructor(readonly reason: unknown) {
    super('Stored wallet data is damaged')
    this.name = 'WalletDataCorruptError'
  }
}

/** A parse failure (SyntaxError from JSON, ZodError from the schema) means damaged data. */
export function isCorruptDataError(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name
  return error instanceof SyntaxError || name === 'ZodError'
}

function asCorrupt(error: unknown): unknown {
  return isCorruptDataError(error) ? new WalletDataCorruptError(error) : error
}

async function readStoredWallets(): Promise<LoadedWallets> {
  const [{ value: legacyRaw }, { value: connectedRaw }] = await Promise.all([
    cloudStorageService.read<unknown>(WALLET_STORAGE_KEY),
    cloudStorageService.read<unknown>(CONNECTED_WALLETS_STORAGE_KEY),
  ]).catch((error: unknown) => {
    throw asCorrupt(error)
  })
  let legacyBox, connectedBox
  try {
    legacyBox = legacyRaw == null ? { activeIndex: 0, addresses: [] } : legacyContainerSchema.parse(legacyRaw)
    connectedBox = connectedRaw == null ? { active: null, addresses: [] } : connectedContainerSchema.parse(connectedRaw)
  }
  catch (error) {
    throw asCorrupt(error)
  }

  // Pre-007 entries have no `kind` and parse as mnemonic wallets.
  const legacy = parseEntries(legacyBox.addresses, w => isMnemonicWallet(w))
  // Anything external that an earlier prototype build put in the legacy key moves over.
  const connected = parseEntries(connectedBox.addresses, w => isExternalWallet(w) && !w.encryptedMnemonic)
  const addresses = sortByOrder([...legacy.wallets, ...connected.wallets], connectedBox.order)

  const active = connectedBox.active
  let activeIndex = active
    ? addresses.findIndex(w => w.address === active.address && w.kind === active.kind)
    : -1
  if (activeIndex < 0) {
    // The legacy index points into the mnemonic-only list, not the sorted one.
    const legacyActive = legacy.wallets[Math.min(Math.max(legacyBox.activeIndex, 0), Math.max(legacy.wallets.length - 1, 0))]
    activeIndex = Math.max(legacyActive ? addresses.indexOf(legacyActive) : 0, 0)
  }
  return { addresses, activeIndex, keptLegacy: legacy.kept, keptConnected: connected.kept }
}

useWalletStore.subscribe(async () => {
  if (!persistReady)
    return
  // Built when the queued write runs, from the state then (never an older
  // list landing after a strict write).
  const job = () => {
    if (!persistReady)
      return Promise.resolve()
    const { activeIndex, addresses } = storable(useWalletStore.getState())
    const active = addresses[activeIndex]
    const connected = addresses.filter(isExternalWallet)
    return Promise.all([
      cloudStorageService.isTelegram && cloudStorageService.set(WALLET_STORAGE_KEY, legacyPayload({ activeIndex, addresses })),
      cloudStorageService.set(CONNECTED_WALLETS_STORAGE_KEY, {
        active: active ? { address: active.address, kind: active.kind } : null,
        addresses: [...connected, ...keptConnected],
        // The user's order across both lists (spec 015). Older builds ignore it.
        order: addresses.map(orderKey),
      }),
    ]).then(() => {})
  }
  await enqueueWrite(job)
})

/**
 * Archive of encrypted phrases a wallet had before a re-encryption (passcode
 * change, recovery) or a sign-out, in keys no older build reads or writes:
 * `wallet-archive_<address>`, then `wallet-archive_<address>-2`, `-3`… when one
 * would pass Telegram's 4096-character value limit. Append-only: nothing is
 * ever dropped from it.
 */
export function walletArchiveKey(address: string, part = 1) {
  return part === 1 ? `${WALLET_ARCHIVE_PREFIX}${address}` : `${WALLET_ARCHIVE_PREFIX}${address}-${part}`
}

const ARCHIVE_MAX_CHARS = 4000

/** `wallet-archive_<address>[-n]` → { address, part }. */
function parseArchiveKey(key: string): { address: string, part: number } | null {
  if (!key.startsWith(WALLET_ARCHIVE_PREFIX))
    return null
  const m = /^(.+?)(?:-(\d+))?$/.exec(key.slice(WALLET_ARCHIVE_PREFIX.length))
  return m ? { address: m[1], part: m[2] ? Number(m[2]) : 1 } : null
}

/**
 * Addresses with an archive (strict: throws when storage can't be listed).
 * After a sign-out these are the wallets "Restore a previous wallet" offers.
 */
export async function listArchivedAddresses(): Promise<string[]> {
  const keys = await cloudStorageService.backend.getKeys()
  return [...new Set(keys.map(parseArchiveKey).filter(Boolean).map(k => k!.address))]
}

async function archiveParts(address: string): Promise<number[]> {
  const keys = await cloudStorageService.backend.getKeys()
  const parts = keys.map(parseArchiveKey).filter(k => k?.address === address).map(k => k!.part)
  return parts.length ? parts.sort((x, y) => x - y) : []
}

async function readArchivePart(address: string, part: number): Promise<string[]> {
  const raw = await cloudStorageService.backend.getItem(walletArchiveKey(address, part))
  if (!raw || raw === 'undefined' || raw === 'null')
    return []
  try {
    const value = JSON.parse(raw) as unknown
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  }
  catch {
    // Damaged: never overwrite it.
    throw new Error('Wallet archive is damaged')
  }
}

/** Blobs archived for `address`, oldest first. Throws when storage can't be read. */
export async function readWalletArchive(address: string): Promise<string[]> {
  const out: string[] = []
  for (const part of await archiveParts(address)) {
    try {
      out.push(...await readArchivePart(address, part))
    }
    catch (error) {
      // A damaged part is skipped (and never written over); a read error throws.
      if (!(error instanceof Error && error.message === 'Wallet archive is damaged'))
        throw error
    }
  }
  return out
}

/** In-app wallets stored but not in this session (e.g. added on another device). Strict. */
export async function readStoredOnlyWallets(): Promise<Wallet[]> {
  return (await readStoredList(useWalletStore.getState().addresses)).extra
}

/**
 * In-app wallets in storage that this session does not hold (added on another
 * device since the list was read). Strict: a read or parse error throws, so a
 * strict write never replaces a list it could not read.
 */
async function storedOnlyWallets(inMemory: Wallet[]): Promise<Wallet[]> {
  return (await readStoredList(inMemory)).extra
}

/**
 * The stored wallet list, strictly: in-app wallets this session does not hold,
 * and every stored blob by address (raw entries, so nothing unparsed is missed).
 */
async function readStoredList(inMemory: Wallet[]): Promise<{ extra: Wallet[], blobs: Map<string, string[]> }> {
  const raw = await cloudStorageService.backend.getItem(WALLET_STORAGE_KEY)
  const blobs = new Map<string, string[]>()
  if (!raw || raw === 'undefined' || raw === 'null')
    return { extra: [], blobs }
  const box = legacyContainerSchema.parse(JSON.parse(raw))
  const known = new Set(inMemory.filter(isMnemonicWallet).map(w => w.address))
  const extra: Wallet[] = []
  for (const entry of box.addresses) {
    const e = entry as { address?: unknown, encryptedMnemonic?: unknown } | null
    if (e && typeof e.address === 'string' && typeof e.encryptedMnemonic === 'string')
      blobs.set(e.address, [...(blobs.get(e.address) ?? []), e.encryptedMnemonic])
    const parsed = walletSchema.safeParse(entry)
    const wallet = parsed.success ? parsed.data as Wallet : undefined
    if (wallet && isMnemonicWallet(wallet) && !known.has(wallet.address)) {
      known.add(wallet.address)
      extra.push(wallet)
    }
  }
  return { extra, blobs }
}

/**
 * Archives every encrypted phrase, from the stored list (raw entries) and from
 * memory, before sign-out wipes the list. Strict: throws if the stored list
 * can't be read or parsed, or an archive write fails; sign-out then stops.
 */
export async function archiveAllWalletBlobs(): Promise<void> {
  const { blobs } = await readStoredList([])
  for (const w of useWalletStore.getState().addresses.filter(isMnemonicWallet))
    blobs.set(w.address, [...(blobs.get(w.address) ?? []), w.encryptedMnemonic])
  for (const [address, list] of blobs)
    await archiveBlobs(address, list)
}

async function archiveBlobs(address: string, blobs: string[]) {
  const parts = await archiveParts(address)
  const all = await readWalletArchive(address)
  const fresh = [...new Set(blobs)].filter(b => !all.includes(b))
  if (!fresh.length)
    return
  let part = parts.at(-1) ?? 1
  let current: string[] = []
  if (parts.length) {
    try {
      current = await readArchivePart(address, part)
    }
    catch (error) {
      if (!(error instanceof Error && error.message === 'Wallet archive is damaged'))
        throw error
      // Damaged: leave it as it is and start a new part.
      part += 1
    }
  }
  for (const blob of fresh) {
    // Full: a new key, never a dropped blob.
    if (current.length && JSON.stringify([...current, blob]).length > ARCHIVE_MAX_CHARS) {
      part += 1
      current = []
    }
    current = [...current, blob]
    await cloudStorageService.backend.setItem(walletArchiveKey(address, part), JSON.stringify(current))
  }
}

/** Pre-007 shape of WALLET_STORAGE_KEY: no `kind`, activeIndex into the mnemonic list. */
function legacyPayload({ activeIndex, addresses }: State) {
  const active = addresses[activeIndex]
  const mnemonic = addresses.filter(isMnemonicWallet)
  const legacyActive = active && isMnemonicWallet(active) ? mnemonic.indexOf(active) : 0
  return {
    activeIndex: Math.max(legacyActive, 0),
    addresses: [...mnemonic.map(({ kind: _kind, ...rest }) => rest), ...keptLegacy],
  }
}

function orderKey(wallet: Wallet) {
  return `${wallet.kind}:${wallet.address}`
}

/** Applies the saved order; wallets it does not list keep their place at the end. */
function sortByOrder(wallets: Wallet[], order: string[] | undefined): Wallet[] {
  if (!order?.length)
    return wallets
  const rank = new Map(order.map((key, i) => [key, i]))
  return wallets
    .map((wallet, i) => ({ wallet, i, r: rank.get(orderKey(wallet)) ?? order.length + i }))
    .sort((a, b) => a.r - b.r)
    .map(x => x.wallet)
}

export function getWallet() {
  const { activeIndex, addresses } = useWalletStore.getState()
  return addresses[activeIndex]
}
