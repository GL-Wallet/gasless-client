import { useWalletSetupActions } from '@/features/wallet-setup'
import { Button } from '@/shared/ui/button'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { useTranslation } from 'react-i18next'

export function WalletSetupPage() {
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  const { theme } = useTheme()
  const { t } = useTranslation()

  const Logo = theme === 'light' ? LogoLight : LogoDark

  return (
    <div className="relative flex-1 flex flex-col">
      <div className="grow flex flex-col justify-center items-center text-center space-y-2">
        <Logo className="size-56" />
        <h1 className="text-xl font-semibold">
          {t('wallet.setup.intro.title')}
        </h1>
        <p className="text-sm text-muted-foreground max-w-72">
          {t('wallet.setup.intro.description')}
        </p>
      </div>

      <div className="space-y-2">
        <Button
          className="w-full"
          onClick={() => void handleCreate()}
          disabled={isBusy}
        >
          {t('wallet.setup.intro.button.create')}
        </Button>
        <Button
          className="w-full"
          variant="ghost"
          onClick={() => void handleImport()}
          disabled={isBusy}
        >
          {t('wallet.setup.intro.button.import')}
        </Button>
      </div>
    </div>
  )
}
