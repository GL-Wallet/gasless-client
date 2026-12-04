import type { Wallet } from '@/entities/wallet'

/** A stable id for a wallet in the list: `kind:address` (spec 015). */
export function walletId(wallet: Pick<Wallet, 'kind' | 'address'>): string {
  return `${wallet.kind}:${wallet.address}`
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}
