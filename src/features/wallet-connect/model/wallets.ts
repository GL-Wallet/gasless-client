import type { ExternalSignerKind } from '@/kernel/signer'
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
