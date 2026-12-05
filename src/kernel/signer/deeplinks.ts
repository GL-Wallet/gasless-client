/**
 * Links that open a wallet app. None of these are verified on real devices
 * yet: see the checklist in openspec/specs/own-wallet/spec.md. Formats come from
 * the @tronweb3 adapters' own helpers (TronLink, TokenPocket, OKX, Bitget)
 * and the wallets' WalletConnect docs (Trust, SafePal).
 *
 * Inside Telegram every link must go through the openLink wrapper
 * (src/shared/lib/telegram/links.ts); custom schemes may be refused there.
 */
import type { ExternalSignerKind } from './types'

/** Opens `url` inside the wallet's DApp browser, where the wallet is injected. */
export function dappBrowserLink(kind: ExternalSignerKind, url: string): string | undefined {
  switch (kind) {
    case 'tronlink': {
      const param = {
        action: 'open',
        actionId: String(Date.now()),
        // Not used by the "open" action; never point it at a third-party host.
        callbackUrl: new URL(url).origin,
        dappIcon: new URL('/favicon.ico', url).toString(),
        dappName: 'Gasless',
        url,
        protocol: 'TronLink',
        version: '1.0',
        chainId: '0x2b6653dc',
      }
      return `tronlinkoutside://pull.activity?param=${encodeURIComponent(JSON.stringify(param))}`
    }
    case 'tokenpocket': {
      const params = {
        url,
        chain: 'TRON',
        source: 'Gasless',
      }
      return `tpdapp://open?params=${encodeURIComponent(JSON.stringify(params))}`
    }
    case 'okx':
      return `okx://wallet/dapp/url?dappUrl=${encodeURIComponent(url)}`
    case 'bitget':
      return `https://bkcode.vip?action=dapp&url=${encodeURIComponent(url)}`
    case 'walletconnect':
      return undefined
  }
}

/** Store pages for "install the wallet". */
export const WALLET_HOMEPAGES: Record<ExternalSignerKind, string> = {
  tronlink: 'https://www.tronlink.org/',
  tokenpocket: 'https://www.tokenpocket.pro/',
  okx: 'https://www.okx.com/web3',
  bitget: 'https://web3.bitget.com/',
  walletconnect: 'https://walletconnect.network/',
}

/**
 * Wallets that support TRON over WalletConnect and have an https universal
 * link (https opens from Telegram; `wc:` may not). Trust is ~96% of TRON
 * WalletConnect users (WalletConnect H1-2026 report).
 */
export interface WcWallet {
  id: 'trust' | 'safepal' | 'bitget' | 'other'
  name: string
  /** Universal link base; `${base}/wc?uri=<encoded uri>` pairs, `${base}/wc` reopens. */
  universalLink?: string
}

export const WC_WALLETS: readonly WcWallet[] = [
  { id: 'trust', name: 'Trust Wallet', universalLink: 'https://link.trustwallet.com' },
  { id: 'safepal', name: 'SafePal', universalLink: 'https://link.safepal.io' },
  { id: 'bitget', name: 'Bitget Wallet', universalLink: 'https://bkcode.vip' },
  { id: 'other', name: 'Other wallet' },
]

/** Pairing link for a WalletConnect URI: universal link when known, else the raw `wc:` URI. */
export function wcPairingLink(wallet: WcWallet, uri: string): string {
  return wallet.universalLink
    ? `${wallet.universalLink}/wc?uri=${encodeURIComponent(uri)}`
    : uri
}

/** Brings the wallet app to the front so the user sees a pending sign request. */
export function wcReopenLink(walletId: WcWallet['id'] | undefined): string | undefined {
  const wallet = WC_WALLETS.find(w => w.id === walletId)
  return wallet?.universalLink ? `${wallet.universalLink}/wc` : undefined
}
