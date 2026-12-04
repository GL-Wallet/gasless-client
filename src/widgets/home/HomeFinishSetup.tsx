import type { PropsWithClassname } from '@/shared/types/react'
import { isMnemonicWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { CARD_SECTION } from '@/shared/ui/card-section'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { Cell, Navigation, Section, Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * Setup progress, one card (Telegram Wallet "Unlock 15% APY · Just one more step").
 * Job: "is my wallet safe and ready?" The ring shows the share of done steps; the
 * subtitle names the next step, biggest risk first (recovery phrase backup,
 * biometrics, first deposit). A tap opens the setup checklist (in-app wallets) or
 * starts the step (connected wallets, which have no checklist). "Wallet created" and
 * "Passcode set" count as done. Gone when all are done.
 */
export function HomeFinishSetup({
  backupPending,
  hasFunds,
  className,
}: PropsWithClassname<{ backupPending: boolean, hasFunds: boolean }>) {
  const { isBiometryAvailable, isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const { t } = useTranslation()
  // Biometrics unlock the passcode, which only guards in-app (mnemonic)
  // wallets. Connected wallets and the plain web have nothing to unlock (spec 007).
  const hasMnemonic = useWalletStore(s => s.addresses.some(isMnemonicWallet))
  const activeIsMnemonic = isMnemonicWallet(useWallet())
  const offerBiometry = isBiometryAvailable && hasMnemonic && isTelegramRuntime()

  const steps = [
    { key: 'created', done: true },
    // A connected wallet has no passcode in Gasless (spec 007).
    activeIsMnemonic && { key: 'passcode', done: true },
    {
      key: 'backup',
      done: !backupPending,
      title: t('home.finishSetup.backup.title'),
      run: () => navigateForward(`${ROUTES.SEED_PHRASE}?from=home`),
    },
    // Only a step when this device has biometrics (never a step the user cannot finish).
    offerBiometry && {
      key: 'biometry',
      done: isBiometryEnabled,
      title: t('home.finishSetup.biometry.title', 'Turn on biometrics'),
      run: () => void handleSwitchBiometry(true),
    },
    {
      key: 'deposit',
      done: hasFunds,
      title: t('home.finishSetup.deposit.title', 'Receive your first USDT'),
      run: () => navigateForward(receivePath('home')),
    },
  ].filter(s => !!s)

  const open = steps.filter(s => !s.done)
  const next = open[0]
  if (!next?.run)
    return null
  const progress = (steps.length - open.length) / steps.length

  return (
    <Section className={cn(CARD_SECTION, className)}>
      <Cell
        Component="button"
        type="button"
        multiline
        // Walt ref-04 "Unlock 15% APY": 64 pt row, 32 pt ring, 17 title over a 15 hint line.
        className="walt-row-64 w-full text-left"
        before={<ProgressRing value={progress} size={32} />}
        subtitle={(
          <span className="text-ds-text-secondary">
            {next.title}
            <span className="sr-only">
              {'. '}
              {t('home.finishSetup.stepsLeft', { count: open.length, defaultValue_one: '{{count}} step left', defaultValue_other: '{{count}} steps left' })}
            </span>
          </span>
        )}
        after={<Navigation />}
        onClick={() => {
          hapticImpact('light')
          if (activeIsMnemonic)
            navigateForward(ROUTES.SETUP_CHECKLIST)
          else
            next.run?.()
        }}
      >
        <Text weight="2">{t('home.finishSetup.title')}</Text>
      </Cell>
    </Section>
  )
}
