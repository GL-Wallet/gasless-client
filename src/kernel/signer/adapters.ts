/**
 * External wallet connections. Adapter code is loaded on demand (dynamic
 * import), so mnemonic-only users never download it; WalletConnect pulls in
 * Reown's SDK and is the largest of them.
 *
 * Only `signTransaction` / `signMessage` are ever called on a wallet. No
 * adapter's sign-and-send method is used anywhere.
 */
import type { WalletAdapterLike } from './adapter-signer'
import type { ExternalSignerKind, Signer } from './types'
import { createAdapterSigner } from './adapter-signer'
import { SignerError, toSignerError } from './errors'

/** Injected adapters (@tronweb3/tronwallet-adapter-*) as far as we use them. */
interface InjectedAdapter extends WalletAdapterLike {
  readonly connected: boolean
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  on: (event: 'accountsChanged' | 'disconnect', listener: (...args: unknown[]) => void) => unknown
}

/** @tronweb3/walletconnect-tron WalletConnectWallet, as far as we use it. */
interface WcWallet {
  connect: (options?: { onUri?: (uri: string) => void }) => Promise<{ address: string }>
  checkConnectStatus: () => Promise<{ address: string }>
  disconnect: () => Promise<void>
  signTransaction: (tx: unknown) => Promise<unknown>
  signMessage: (message: string) => Promise<unknown>
  on: (event: 'disconnect' | 'accountsChanged', listener: (...args: any[]) => void) => () => void
}

const INJECTED_CONFIG = {
  // We open wallets ourselves (Telegram needs openLink, see deeplinks.ts).
  openAppWithDeeplink: false,
  openUrlWhenWalletNotFound: false,
  checkTimeout: 3000,
}

const WC_PROJECT_ID: string | undefined = import.meta.env.VITE_WC_PROJECT_ID || undefined

export function isWalletConnectConfigured(): boolean {
  return !!WC_PROJECT_ID
}

/** Wallet objects injected into the page (wallet DApp browser or extension). */
export function detectInjected(): Record<Exclude<ExternalSignerKind, 'walletconnect'>, boolean> {
  const w = window as unknown as Record<string, any>
  return {
    // OKX, Bitget and TokenPocket browsers also inject window.tronWeb: only
    // count a bare tronWeb as TronLink when none of them is present.
    tronlink: !!(w.tronLink || w.tron?.isTronLink
      || (w.tronWeb && !w.okxwallet && !w.bitkeep && !w.tokenpocket)),
    tokenpocket: !!w.tokenpocket,
    okx: !!w.okxwallet?.tronLink,
    bitget: !!w.bitkeep?.tronLink,
  }
}

const injected = new Map<ExternalSignerKind, Promise<InjectedAdapter>>()

async function loadInjected(kind: Exclude<ExternalSignerKind, 'walletconnect'>): Promise<InjectedAdapter> {
  let pending = injected.get(kind)
  if (!pending) {
    pending = (async () => {
      switch (kind) {
        case 'tronlink': {
          const { TronLinkAdapter } = await import('@tronweb3/tronwallet-adapter-tronlink')
          return new TronLinkAdapter({ ...INJECTED_CONFIG, dappName: 'Gasless' }) as unknown as InjectedAdapter
        }
        case 'tokenpocket': {
          const { TokenPocketAdapter } = await import('@tronweb3/tronwallet-adapter-tokenpocket')
          return new TokenPocketAdapter(INJECTED_CONFIG) as unknown as InjectedAdapter
        }
        case 'okx': {
          const { OkxWalletAdapter } = await import('@tronweb3/tronwallet-adapter-okxwallet')
          return new OkxWalletAdapter(INJECTED_CONFIG) as unknown as InjectedAdapter
        }
        case 'bitget': {
          const { BitKeepAdapter } = await import('@tronweb3/tronwallet-adapter-bitkeep')
          return new BitKeepAdapter(INJECTED_CONFIG) as unknown as InjectedAdapter
        }
      }
    })()
    injected.set(kind, pending)
    // A failed load (offline) must not stick.
    pending.catch(() => injected.delete(kind))
  }
  return pending
}

let wcPending: Promise<WcWallet> | undefined
let wcAddress: string | null = null

async function loadWalletConnect(): Promise<WcWallet> {
  if (!WC_PROJECT_ID)
    throw new SignerError('WALLET_UNSUPPORTED', 'WalletConnect is not configured (VITE_WC_PROJECT_ID)')
  wcPending ??= (async () => {
    const { WalletConnectWallet, WalletConnectChainID } = await import('@tronweb3/walletconnect-tron')
    const wallet = new WalletConnectWallet({
      network: import.meta.env.DEV ? WalletConnectChainID.Shasta : WalletConnectChainID.Mainnet,
      options: {
        projectId: WC_PROJECT_ID,
        metadata: {
          name: 'Gasless',
          description: 'Send USDT on TRON without TRX for energy',
          url: window.location.origin,
          icons: [new URL('/favicon.ico', window.location.origin).toString()],
        },
      },
      allWallets: 'HIDE',
      enableAnalytics: false,
    }) as unknown as WcWallet
    wallet.on('disconnect', () => {
      wcAddress = null
    })
    wallet.on('accountsChanged', (accounts: string[]) => {
      wcAddress = accounts?.[0] ?? null
    })
    return wallet
  })()
  wcPending.catch(() => {
    wcPending = undefined
  })
  return wcPending
}

function wcAdapterLike(wallet: WcWallet): WalletAdapterLike {
  return {
    get address() {
      return wcAddress
    },
    signTransaction: tx => wallet.signTransaction(tx),
    signMessage: async (message) => {
      const result = await wallet.signMessage(message)
      // Some wallets answer `{ signature }`, some the bare string.
      return typeof result === 'string' ? result : (result as { signature?: string })?.signature ?? ''
    },
  }
}

export interface ConnectOptions {
  /** WalletConnect: called with the pairing URI (render a QR / open a wallet link). */
  onUri?: (uri: string) => void
  /**
   * WalletConnect: end any existing session first, so the user can pair
   * another account (reconnect). Without it, connect() reuses the session.
   */
  fresh?: boolean
}

/** Ends a stored WalletConnect session, also one not restored in this page yet. */
async function endWalletConnectSession(wallet: WcWallet) {
  if (!wcAddress) {
    const status = await wallet.checkConnectStatus()
    wcAddress = status.address || null
  }
  if (wcAddress) {
    wcAddress = null
    await wallet.disconnect()
  }
}

/** Asks the wallet for its account. Returns the base58 address. */
export async function connectWallet(kind: ExternalSignerKind, options: ConnectOptions = {}): Promise<string> {
  try {
    if (kind === 'walletconnect') {
      const wallet = await loadWalletConnect()
      if (options.fresh)
        await endWalletConnectSession(wallet).catch(error => console.warn('[signer] could not end the old session', error))
      const { address } = await wallet.connect({ onUri: options.onUri ?? (() => {}) })
      if (!address)
        throw new SignerError('WALLET_NOT_CONNECTED', 'The wallet did not share an address')
      wcAddress = address
      return address
    }
    const adapter = await loadInjected(kind)
    if (!adapter.connected)
      await adapter.connect()
    if (!adapter.address)
      throw new SignerError('WALLET_NOT_CONNECTED', 'The wallet did not share an address')
    return adapter.address
  }
  catch (error) {
    throw toSignerError(error)
  }
}

/**
 * Signer for a wallet the user connected earlier. Restores the connection
 * (WalletConnect session from storage, injected provider) and checks that the
 * wallet is still on `address`. Throws WALLET_NOT_CONNECTED when the user has
 * to reconnect.
 */
export async function getExternalSigner(kind: ExternalSignerKind, address: string): Promise<Signer> {
  try {
    if (kind === 'walletconnect') {
      const wallet = await loadWalletConnect()
      if (wcAddress !== address) {
        const status = await wallet.checkConnectStatus()
        wcAddress = status.address || null
      }
      if (wcAddress !== address) {
        throw new SignerError(
          'WALLET_NOT_CONNECTED',
          wcAddress ? 'The WalletConnect session is for another account' : 'The WalletConnect session has ended',
        )
      }
      return createAdapterSigner(kind, address, wcAdapterLike(wallet))
    }
    const adapter = await loadInjected(kind)
    if (!detectInjected()[kind])
      throw new SignerError('WALLET_NOT_CONNECTED', 'The wallet is not available in this browser')
    if (!adapter.connected)
      await adapter.connect()
    if (adapter.address !== address) {
      throw new SignerError(
        'WALLET_NOT_CONNECTED',
        adapter.address ? 'The wallet is on another account' : 'The wallet is not connected',
      )
    }
    return createAdapterSigner(kind, address, adapter)
  }
  catch (error) {
    throw toSignerError(error)
  }
}

/** Ends the session on our side (and, for WalletConnect, on the wallet's side). */
export async function disconnectWallet(kind: ExternalSignerKind): Promise<void> {
  try {
    if (kind === 'walletconnect') {
      // Load it even if this page never used it: the session is in storage
      // and would otherwise come back on the next "Connect".
      if (!isWalletConnectConfigured())
        return
      await endWalletConnectSession(await loadWalletConnect())
      return
    }
    const pending = injected.get(kind)
    if (pending)
      await (await pending).disconnect()
  }
  catch (error) {
    console.warn('[signer] disconnect failed', error)
  }
}
