import type { CreateWallet, Wallet } from './types'
import { cloudStorageService } from '@/kernel/cloud-storage'

import { disconnectWallet, isExternalKind } from '@/kernel/signer'
import { tronService } from '@/kernel/tron'
import { clearWebSession, getWebSession } from '@/kernel/web-auth'

import { produce } from 'immer'
import { create } from 'zustand'
import { WALLET_STORAGE_KEY } from '../constants'
import { walletStoreSchema } from './schema'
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
  updateWalletDetails: (data: Partial<Wallet>) => void
  removeWallet: (walletIndex: number) => Promise<void>
  fetchWalletBalances: (address: string) => Promise<void>
  getNextWalletName: () => string
  resetStore: () => void
}

const initialState: State = {
  activeIndex: 0,
  addresses: [],
}

export const useWalletStore = create<State & Actions>((set, get) => ({
  ...initialState,

  async loadWallets() {
    try {
      const rawData = await cloudStorageService.get(WALLET_STORAGE_KEY)
      const data = walletStoreSchema.parse(rawData)
      set(storable(data))
    }
    catch {
      set(initialState)
    }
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
        draft.addresses.splice(walletIndex, 1)
        draft.activeIndex = Math.max(draft.activeIndex - 1, 0)
      }),
    )
  },

  async fetchWalletBalances(address) {
    const active = get().addresses[get().activeIndex]
    let balances
    if (isMnemonicWallet(active)) {
      // Unchanged for the in-app wallet: needs the unlocked key.
      const privateKey = getPrivateKey()
      if (!privateKey)
        return
      balances = await tronService.fetchBalances(address, privateKey)
    }
    else {
      // A connected wallet: balances are public, no key involved.
      balances = await tronService.fetchBalances(address)
    }
    if (!balances)
      return

    set(
      produce<State>((draft) => {
        draft.addresses[draft.activeIndex].balances = balances
      }),
    )
  },

  setActiveWallet(index: number) {
    set(state => ({ ...state, activeIndex: index }))
  },

  getNextWalletName() {
    const { addresses } = get()
    return `Wallet ${addresses.length + 1}`
  },

  resetStore() {
    set(initialState)
  },
}))

useWalletStore.subscribe(async (state) => {
  const { activeIndex, addresses } = storable(state)
  await cloudStorageService.set(WALLET_STORAGE_KEY, { activeIndex, addresses })
})

export function getWallet() {
  const { activeIndex, addresses } = useWalletStore.getState()
  return addresses[activeIndex]
}
