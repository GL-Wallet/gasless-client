import { useCreateWallet } from '@/features/wallet-setup/model/useCreateWallet'
import { useAuth } from '@/kernel/auth'

import { ROUTES } from '@/shared/constants/routes'
import { Button } from '@/shared/ui/button'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

export function WalletSetupPage() {
  const { authenticate } = useAuth()
  const { createWallet } = useCreateWallet()

  const { theme } = useTheme()

  const { t } = useTranslation()

  const handleCreateWallet = () => {
    authenticate({ actionType: 'setup' })
      .then(passcode => createWallet({ passcode }))
      .then(() => navigate(ROUTES.SEED_PHRASE))
  }

  const handleImportWallet = () => {
    authenticate({ actionType: 'setup' }).then(() =>
      navigate(ROUTES.WALLET_IMPORT),
    )
  }

  const Comp = theme === 'light' ? LogoLight : LogoDark

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="flex grow flex-col items-center justify-center text-center">
        <Comp className="size-56" />
        <h1 className="-mt-6 text-title1 text-ds-text">
          {t('wallet.setup.title', 'Your USDT wallet in Telegram')}
        </h1>
        <p className="mt-2 max-w-72 text-body text-ds-text-secondary">
          {t('wallet.setup.subtitle', 'Create a new TRON wallet or import one you already use.')}
        </p>
      </div>

      {/* One primary action; import is a quieter alternative. */}
      <div className="space-y-2">
        <Button variant="primary" size="lg" className="w-full" onClick={handleCreateWallet}>
          {t('wallet.setup.create.button')}
        </Button>
        <Button variant="ghost" size="lg" className="w-full" onClick={handleImportWallet}>
          {t('wallet.setup.import.button.import')}
        </Button>
      </div>
    </div>
  )
}
