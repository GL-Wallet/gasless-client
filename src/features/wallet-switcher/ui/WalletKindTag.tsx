import type { Wallet } from '@/entities/wallet'
import { useTranslation } from 'react-i18next'
import { isExternalWallet } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { cn } from '@/shared/lib/utils'

/**
 * Where the keys live (spec 015): "Gasless" for an in-app wallet, the wallet
 * app for a connected one. Shown in the switcher row subtitle, before the address.
 */
export function WalletKindTag({ wallet, className }: { wallet: Pick<Wallet, 'kind' | 'wcWalletId' | 'peerName'>, className?: string }) {
  const { t } = useTranslation()
  const external = isExternalWallet(wallet as Wallet)
  const label = walletKindLabel(wallet)
  return (
    <span
      className={cn(
        'text-ds-text-secondary',
        className,
      )}
      title={external
        ? t('ownWallet.badge.hint', { defaultValue: 'Connected wallet: keys stay in the wallet app' })
        : t('ownWallet.badge.inApp', { defaultValue: 'In-app wallet: keys are in Gasless, locked by your passcode' })}
    >
      {label}
    </span>
  )
}
