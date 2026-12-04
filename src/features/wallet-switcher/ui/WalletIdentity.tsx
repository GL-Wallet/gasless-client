import type { Wallet } from '@/entities/wallet'
import { WalletMark } from '@/features/wallet-connect/ui/WalletMark'
import { WalletAvatar } from './WalletAvatar'

/** The wallet app behind a connected wallet, when we have its logo or brand mark. */
function providerMark(wallet: Pick<Wallet, 'kind' | 'wcWalletId'>): string | undefined {
  if (wallet.kind === 'mnemonic')
    return undefined
  if (wallet.kind === 'walletconnect')
    return wallet.wcWalletId && wallet.wcWalletId !== 'other' ? wallet.wcWalletId : undefined
  return wallet.kind
}

/**
 * A wallet's picture in the switcher (spec 015): a connected wallet shows its
 * wallet app's logo, an in-app wallet a coloured initial. A connected wallet
 * from an unknown app keeps the initial with a link mark.
 */
export function WalletIdentity({ wallet }: { wallet: Pick<Wallet, 'kind' | 'wcWalletId' | 'address' | 'name'> }) {
  const mark = providerMark(wallet)
  return mark ? <WalletMark id={mark} /> : <WalletAvatar wallet={wallet} />
}
