import { useWallet } from '@/entities/wallet'
import {
  SeedPhraseConfirmation,
  useSeedPhrase,
  useWalletSetupStatus,
} from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { ResponsivePageHeader } from '@/shared/ui/responsive-page-header'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

export function SeedPhraseConfirmationPage() {
  const seedPhrase = useSeedPhrase()
  const wallet = useWallet()
  const markBackupDone = useWalletSetupStatus(s => s.markBackupDone)
  const fromHome = new URLSearchParams(useSearch()).get('from') === 'home'

  const { t } = useTranslation()

  useEffect(() => {
    if (!seedPhrase)
      navigate(ROUTES.WALLET_SETUP)
  }, [seedPhrase])

  const handleConfirmed = () => {
    if (wallet)
      markBackupDone(wallet.address)
    track('seed_backup_confirmed')
    navigate(
      fromHome
        ? ROUTES.HOME
        : `${ROUTES.WALLET_CREATION_SUCCESS}?source=post_create`,
    )
  }

  return (
    <div className="flex-1 flex flex-col items-center">
      <ResponsivePageHeader
        title={t('wallet.setup.confirmSeedPhrase.heading')}
        description={t('wallet.setup.confirmSeedPhrase.lead')}
      />

      {seedPhrase && (
        <SeedPhraseConfirmation
          seedPhrase={seedPhrase}
          onConfirmed={handleConfirmed}
          className="mt-4"
        />
      )}
    </div>
  )
}
