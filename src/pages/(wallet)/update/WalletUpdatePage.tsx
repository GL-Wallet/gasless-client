import { useTranslation } from 'react-i18next'
import { useWallet, useWalletStore } from '@/entities/wallet'

import { WalletCustomizationForm } from '@/features/wallet-setup'
import { navigateBack } from '@/shared/lib/motion'
import { ResponsivePageHeader } from '@/shared/ui/responsive-page-header'

export function WalletUpdatePage() {
  const wallet = useWallet()
  const updateWalletDetails = useWalletStore(
    store => store.updateWalletDetails,
  )

  const { t } = useTranslation()

  const onSubmit = (walletName: string) => {
    updateWalletDetails({ name: walletName })
    // Back to where rename was opened (More ▸ Wallets).
    navigateBack()
  }

  return (
    <div className="flex-1 flex flex-col items-center text-center pt-8 space-y-8">
      <ResponsivePageHeader
        title={t('wallet.setup.customize.title')}
        description={t('wallet.setup.customize.description')}
        className="max-w-64"
      />

      <WalletCustomizationForm
        defaultValues={{ name: wallet.name! }}
        onSubmit={onSubmit}
      />
    </div>
  )
}
