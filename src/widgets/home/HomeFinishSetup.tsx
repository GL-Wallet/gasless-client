import type { PropsWithClassname } from '@/shared/types/react'
import { isMnemonicWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { Caption, Tappable, Text } from '@telegram-apps/telegram-ui'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * Setup progress, one pill (Telegram Wallet "Unlock 15% APY · Just one more step").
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

  const pct = Math.round(progress * 100)
  const go = () => {
    hapticImpact('light')
    if (activeIsMnemonic)
      navigateForward(ROUTES.SETUP_CHECKLIST)
    else
      next.run?.()
  }

  return (
    // Walt ref-04 "75 % Unlock 15 % APY": a full pill, 32 pt ring with the share
    // done, "Finish setup · 75%" over the next step, a chevron. Opens the checklist.
    <Tappable
      Component="button"
      type="button"
      onClick={go}
      data-testid="home-setup"
      className={cn('hl-setup flex min-h-14 w-full items-center gap-3 py-2 pl-3 pr-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ds-accent', className)}
    >
      <ProgressRing value={progress} size={36} />
      <span className="flex min-w-0 flex-1 flex-col">
        <Text weight="2" className="truncate !leading-5">{t('home.finishSetup.pill', { defaultValue: 'Finish setup · {{pct}}%', pct })}</Text>
        <Caption level="1" className="truncate text-ds-text-secondary">
          {next.title}
          <span className="sr-only">
            {'. '}
            {t('home.finishSetup.stepsLeft', { count: open.length, defaultValue_one: '{{count}} step left', defaultValue_other: '{{count}} steps left' })}
          </span>
        </Caption>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ds-text-secondary" />
    </Tappable>
  )
}
