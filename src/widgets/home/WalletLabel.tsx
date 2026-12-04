import { WalletSwitcher } from '@/features/wallet-switcher'
import { Caption } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * The label above the Home balance (owner decision): no wallet pill. One
 * wallet: "Total Balance" (13 pt hint, Walt). Two or more: ui/own-wallet's WalletLabelPicker,
 * the active wallet's name with a chevron that opens the Wallets sheet.
 */
export function WalletLabel() {
  const { t } = useTranslation()
  return (
    <WalletSwitcher>
      <Caption level="1" className="text-ds-text-secondary">{t('wallet.balance.totalTitle', 'Total Balance')}</Caption>
    </WalletSwitcher>
  )
}
