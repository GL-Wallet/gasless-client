import type { Wallet } from '@/entities/wallet'
import type { PropsWithClassname } from '@/shared/types/react'
import { isExternalWallet } from '@/entities/wallet'
import { cn } from '@/shared/lib/utils'
import { Link2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { WALLET_LABELS } from '../model/wallets'

/** "TronLink" / "WalletConnect" pill for a connected wallet; nothing for an in-app wallet. */
export function WalletKindBadge({ wallet, className }: PropsWithClassname<{ wallet: Wallet | undefined }>) {
  const { t } = useTranslation()
  if (!isExternalWallet(wallet))
    return null
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-none text-muted-foreground', className)}
      title={t('ownWallet.badge.hint', { defaultValue: 'Connected wallet: keys stay in the wallet app' })}
      data-testid="wallet-kind-badge"
    >
      <Link2 className="size-3" />
      {WALLET_LABELS[wallet.kind]}
    </span>
  )
}
