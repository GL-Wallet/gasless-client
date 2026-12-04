import type { CreateWallet, Wallet } from './types'
import type { Rekey } from './vault'

import { cloudStorageService } from '@/kernel/cloud-storage'
import { disconnectWallet, isExternalKind } from '@/kernel/signer'
import { tronService } from '@/kernel/tron'

import { clearWebSession, getWebSession } from '@/kernel/web-auth'
import { produce } from 'immer'
import { create } from 'zustand'
import { CONNECTED_WALLETS_STORAGE_KEY, WALLET_NAME_MAX, WALLET_STORAGE_KEY } from '../constants'
import { connectedContainerSchema, legacyContainerSchema, walletSchema } from './schema'
import { isExternalWallet, isMnemonicWallet } from './types'
import { getPrivateKey } from './utils'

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
   * The replaced blobs stay in `previousEncryptedMnemonics` (see Rekey).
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

    // Connecting the same external wallet again just selects it.
    const existing = get().addresses.findIndex(w => w.address === data.address && w.kind === kind)
    if (existing >= 0 && kind !== 'mnemonic') {
      set(
        produce((draft) => {
          Object.assign(draft.addresses[existing], { wcWalletId: data.wcWalletId, peerName: data.peerName })
          draft.activeIndex = existing
        }),
      )
      return
    }

    set(
      produce((draft) => {
        const name = data.name ?? get().getNextWalletName()
        draft.addresses.push({ ...data, kind, name, balances: { TRX: 0, USDT: 0 } })
        draft.activeIndex = draft.addresses.length - 1
      }),
    )
  },

  async rekeyWallets(updates) {
    if (!updates.length)
      return
    if (!persistReady)
      throw new Error('Wallet storage was not read; refusing to write')
    const byAddress = new Map(updates.map(u => [u.address, u]))
    const current = get()
    const addresses = current.addresses.map((w) => {
      const u = isMnemonicWallet(w) ? byAddress.get(w.address) : undefined
      return u ? { ...w, encryptedMnemonic: u.encryptedMnemonic, previousEncryptedMnemonics: u.previousEncryptedMnemonics } : w
    })
    if (addresses.filter((w, i) => w !== current.addresses[i]).length !== byAddress.size)
      throw new Error('Some wallets to re-encrypt are not in the list')
    const next = { activeIndex: current.activeIndex, addresses }
    // Strict: a storage error throws here, before the app state changes.
    await cloudStorageService.backend.setItem(WALLET_STORAGE_KEY, JSON.stringify(legacyPayload(next)))
    set(next)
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
      if (!sameKindLeft && isExternalKind(removed.kind))
        void disconnectWallet(removed.kind)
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
    let balances
    if (isMnemonicWallet(target)) {
      // Unchanged for the in-app wallet: needs the unlocked key.
      const privateKey = getPrivateKey()
      if (!privateKey)
        return false
      balances = await tronService.fetchBalances(address, privateKey)
    }
    else {
      // A connected wallet: balances are public, no key involved.
      balances = await tronService.fetchBalances(address)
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

useWalletStore.subscribe(async (state) => {
  if (!persistReady)
    return
  const { activeIndex, addresses } = storable(state)
  const active = addresses[activeIndex]
  const connected = addresses.filter(isExternalWallet)
  const writes: Promise<void>[] = []
  if (cloudStorageService.isTelegram)
    writes.push(cloudStorageService.set(WALLET_STORAGE_KEY, legacyPayload({ activeIndex, addresses })))
  writes.push(cloudStorageService.set(CONNECTED_WALLETS_STORAGE_KEY, {
    active: active ? { address: active.address, kind: active.kind } : null,
    addresses: [...connected, ...keptConnected],
    // The user's order across both lists (spec 015). Older builds ignore it.
    order: addresses.map(orderKey),
  }))
  await Promise.all(writes)
})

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
