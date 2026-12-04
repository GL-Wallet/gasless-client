import type { PropsWithClassname } from '@/shared/types/react'
import { isMnemonicWallet, useWalletStore } from '@/entities/wallet'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { ROUTES } from '@/shared/constants/routes'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { cn } from '@/shared/lib/utils'
import { LinkItem } from '@/shared/ui/link-item'
import { SwitchItem } from '@/shared/ui/switch-item'
import { Fingerprint, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * "Finish setting up": recovery phrase backup (only for wallets created here
 * whose confirmation was not finished) and biometrics.
 */
export function HomeFinishSetup({
  backupPending,
  className,
}: PropsWithClassname<{ backupPending: boolean }>) {
  const { isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const { t } = useTranslation()
  // Biometrics unlock the passcode, which only guards in-app (mnemonic)
  // wallets. Connected wallets and the plain web have nothing to unlock (spec 007).
  const hasMnemonic = useWalletStore(s => s.addresses.some(isMnemonicWallet))
  const offerBiometry = !isBiometryEnabled && hasMnemonic && isTelegramRuntime()

  if (!backupPending && !offerBiometry)
    return null

  return (
    <section className={cn('w-full space-y-3', className)}>
      <h3 className="text-md font-bold text-neutral-600 dark:text-muted-foreground">
        {t('home.finishSetup.title')}
      </h3>
      <div className="space-y-2">
        {backupPending && (
          <LinkItem
            href={`${ROUTES.SEED_PHRASE}?from=home`}
            icon={<ShieldAlert className="size-5 text-amber-500" />}
            title={t('home.finishSetup.backup.title')}
            description={t('home.finishSetup.backup.description')}
            className="py-3 dark:bg-secondary/60"
          />
        )}
        {offerBiometry && (
          <SwitchItem
            title={t('setting.useBiometrics')}
            checked={isBiometryEnabled}
            onCheckedChange={handleSwitchBiometry}
            className="dark:bg-secondary/60"
            icon={<Fingerprint className="size-5" />}
          />
        )}
      </div>
    </section>
  )
}
