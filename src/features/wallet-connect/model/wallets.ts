import type { Wallet } from '@/entities/wallet'
import type { ExternalSignerKind } from '@/kernel/signer'
import { WC_WALLETS } from '@/kernel/signer'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { getPlatform } from '@/shared/lib/telegram'

export const WALLET_LABELS: Record<ExternalSignerKind, string> = {
  tronlink: 'TronLink',
  walletconnect: 'WalletConnect',
  tokenpocket: 'TokenPocket',
  okx: 'OKX Wallet',
  bitget: 'Bitget Wallet',
}

/** Injected wallets, in the order offered. */
export const INJECTED_KINDS = ['tronlink', 'tokenpocket', 'okx', 'bitget'] as const

export function isMobileDevice(): boolean {
  if (isTelegramRuntime())
    return ['ios', 'android', 'android_x'].includes(getPlatform())
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent)
}

/** URL a wallet's DApp browser should open to land on this screen and auto-connect. */
export function connectPageUrl(kind: ExternalSignerKind): string {
  return `${window.location.origin}/connect-wallet?wallet=${kind}`
}

/**
 * Where the keys of a wallet live, as a short label for badges (spec 015):
 * "Gasless" for an in-app wallet, the wallet app for a connected one. A
 * WalletConnect wallet shows the app it was paired with when we know it.
 */
export function walletKindLabel(wallet: Pick<Wallet, 'kind' | 'wcWalletId' | 'peerName'>): string {
  if (wallet.kind === 'mnemonic')
    return 'Gasless'
  if (wallet.kind === 'walletconnect') {
    const known = WC_WALLETS.find(w => w.id === wallet.wcWalletId && w.id !== 'other')
    return known?.name ?? wallet.peerName?.slice(0, 20) ?? WALLET_LABELS.walletconnect
  }
  return WALLET_LABELS[wallet.kind]
}
