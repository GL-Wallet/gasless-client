import { useWalletSetupActions } from '@/features/wallet-setup'
import { useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { useTranslation } from 'react-i18next'

export function WalletSetupPage() {
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  const { theme } = useTheme()
  const { t } = useTranslation()

  // Native bottom buttons: Create = MainButton, Import = SecondaryButton (7.10+).
  // Each in-page button stays as the fallback for its own native button.
  const isNativeCreate = useMainButton({
    text: t('wallet.setup.intro.button.create'),
    onClick: () => void handleCreate(),
    loading: isBusy,
    shine: true,
  })
  const isNativeImport = useSecondaryButton(isNativeCreate
    ? { text: t('wallet.setup.intro.button.import'), onClick: () => void handleImport(), enabled: !isBusy }
    : null)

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
          className={cn('w-full', isNativeCreate && 'hidden')}
          onClick={() => void handleCreate()}
          disabled={isBusy}
        >
          {t('wallet.setup.intro.button.create')}
        </Button>
        <Button
          className={cn('w-full', isNativeImport && 'hidden')}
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
