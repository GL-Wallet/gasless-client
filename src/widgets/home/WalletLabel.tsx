import { WalletSwitcher } from '@/features/wallet-switcher'
import { Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * The label above the Home balance (owner decision): no wallet pill. One
 * wallet: "Total Balance" (17 regular, owner reference). Two or more: ui/own-wallet's WalletLabelPicker,
 * the active wallet's name with a chevron that opens the Wallets sheet.
 */
export function WalletLabel() {
  const { t } = useTranslation()
  return (
    <WalletSwitcher>
      <Text className="text-ds-text">{t('wallet.balance.totalTitle', 'Total Balance')}</Text>
    </WalletSwitcher>
  )
}
