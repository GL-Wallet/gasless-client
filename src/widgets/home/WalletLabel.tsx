import { WalletSwitcher } from '@/features/wallet-switcher'
import { Subheadline } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * The label above the Home balance (owner decision): no wallet pill. One
 * wallet: "Total Balance". Two or more: ui/own-wallet's WalletLabelPicker,
 * the active wallet's name with a chevron that opens the Wallets sheet.
 */
export function WalletLabel() {
  const { t } = useTranslation()
  return (
    <WalletSwitcher>
      <Subheadline className="text-ds-text">{t('wallet.balance.totalTitle', 'Total Balance')}</Subheadline>
    </WalletSwitcher>
  )
}
