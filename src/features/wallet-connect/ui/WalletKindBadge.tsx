import type { Wallet } from '@/entities/wallet'
import type { PropsWithClassname } from '@/shared/types/react'
import { Caption } from '@telegram-apps/telegram-ui'
import { Link2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isExternalWallet } from '@/entities/wallet'
import { cn } from '@/shared/lib/utils'
import { walletKindLabel } from '../model/wallets'

/**
 * "Connected · TronLink" under the wallet switcher on Home (spec 015): the
 * keys of this wallet live in another app. Nothing for an in-app wallet.
 */
export function WalletKindBadge({ wallet, className }: PropsWithClassname<{ wallet: Wallet | undefined }>) {
  const { t } = useTranslation()
  if (!isExternalWallet(wallet))
    return null
  return (
    <Caption
      level="1"
      weight="2"
      Component="span"
      className={cn('ds-aa inline-flex h-6 items-center gap-1 rounded-full bg-ds-accent-tint px-2.5 text-footnote text-ds-link-strong', className)}
      title={t('ownWallet.badge.hint', { defaultValue: 'Connected wallet: keys stay in the wallet app' })}
      data-testid="wallet-kind-badge"
    >
      <Link2 className="size-3.5" aria-hidden strokeWidth={2.25} />
      {t('ownWallet.badge.connectedTo', { wallet: walletKindLabel(wallet), defaultValue: 'Connected · {{wallet}}' })}
    </Caption>
  )
}
