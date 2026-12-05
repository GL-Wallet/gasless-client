import { ArrowDown, Fingerprint, ShieldCheck, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { isMnemonicWallet, useWallet } from '@/entities/wallet'
import { useAddToHome } from '@/features/add-to-home'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { useWalletSetupEntry } from '@/features/wallet-setup'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'

export interface Step {
  key: string
  title: string
  done: boolean
  icon?: React.ReactNode
  onOpen?: () => void
}

/**
 * The setup steps of the current wallet, in order (shared by the checklist
 * and the "Phrase backed up" moment, which shows the same progress).
 */
export function useSetupSteps(): Step[] {
  const { t } = useTranslation()
  const wallet = useWallet()
  const { entry } = useWalletSetupEntry(wallet.address)
  const { isBiometryAvailable, isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const hasUsdt = wallet.balances.USDT > 0
  // Home screen shortcut: a step where the client supports it.
  const home = useAddToHome()
  const imported = entry?.origin === 'imported'
  const steps: Step[] = [
    { key: 'created', done: true, title: imported ? t('setup.checklist.imported', 'Wallet imported') : t('setup.checklist.created', 'Wallet created') },
    { key: 'passcode', done: true, title: t('setup.checklist.passcode', 'Passcode set') },
    ...(imported
      ? []
      : [{
          key: 'backup',
          done: entry?.backup !== 'pending',
          title: entry?.backup === 'pending' ? t('setup.checklist.backupOpen', 'Back up recovery phrase') : t('setup.checklist.backup', 'Recovery phrase backed up'),
          icon: <ShieldCheck />,
          onOpen: () => navigateForward(`${ROUTES.SEED_PHRASE}?from=home`),
        }]),
    // Biometrics unlock the passcode: in-app wallets inside Telegram only (spec 007).
    ...(isBiometryAvailable && isMnemonicWallet(wallet) && isTelegramRuntime()
      ? [{
          key: 'biometry',
          done: isBiometryEnabled,
          title: isBiometryEnabled ? t('setup.checklist.biometry', 'Biometrics on') : t('setup.checklist.biometryOpen', 'Turn on biometrics'),
          icon: <Fingerprint />,
          onOpen: () => {
            hapticImpact('light')
            void handleSwitchBiometry(true)
          },
        }]
      : []),
    {
      key: 'deposit',
      done: hasUsdt,
      title: hasUsdt ? t('setup.checklist.deposit', 'First USDT received') : t('setup.checklist.depositOpen', 'Receive your first USDT'),
      icon: <ArrowDown />,
      onOpen: () => navigateForward(receivePath('home')),
    },
    ...(home.step
      ? [{
          key: 'home-screen',
          done: home.step === 'done',
          title: home.step === 'done' ? t('setup.checklist.addedToHome', 'On your Home Screen') : t('setup.checklist.addToHome', 'Add Gasless to Home Screen'),
          icon: <Smartphone />,
          onOpen: () => navigateForward(ROUTES.ADD_TO_HOME),
        }]
      : []),
  ]
  return steps
}
