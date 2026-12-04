import type { PropsWithClassname } from '@/shared/types/react'
import type { ReactNode } from 'react'
import { isMnemonicWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { Cell, Navigation, Section } from '@telegram-apps/telegram-ui'
import { ArrowDown, Fingerprint, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function StepIcon({ children, tone = 'accent' }: { children: ReactNode, tone?: 'accent' | 'warning' }) {
  return (
    <span
      aria-hidden
      className={tone === 'accent'
        ? 'flex size-8 items-center justify-center rounded-lg bg-ds-accent text-ds-on-accent [&_svg]:size-5'
        : 'flex size-8 items-center justify-center rounded-lg bg-ds-warning-bg text-ds-warning [&_svg]:size-5'}
    >
      {children}
    </span>
  )
}

/**
 * Setup progress (Telegram Wallet "finish setup"). Job: "is my wallet safe and
 * ready?" A ring with the share of done steps, then only the open steps, the
 * biggest risk first: recovery phrase backup, biometrics, first deposit.
 * "Wallet created" and "Passcode set" count as done. Gone when all are done.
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
      row: (
        <Cell
          key="backup"
          Component="button"
          type="button"
          className="w-full text-left"
          before={<StepIcon tone="warning"><ShieldAlert /></StepIcon>}
          subtitle={<span className="text-ds-text-secondary">{t('home.finishSetup.backup.description')}</span>}
          multiline
          after={<Navigation />}
          onClick={() => navigateForward(`${ROUTES.SEED_PHRASE}?from=home`)}
        >
          {t('home.finishSetup.backup.title')}
        </Cell>
      ),
    },
    // Only a step when this device has biometrics (never a step the user cannot finish).
    offerBiometry && {
      key: 'biometry',
      done: isBiometryEnabled,
      row: (
        <Cell
          key="biometry"
          Component="button"
          type="button"
          className="w-full text-left"
          before={<StepIcon><Fingerprint /></StepIcon>}
          subtitle={<span className="text-ds-text-secondary">{t('home.finishSetup.biometry.description', 'Unlock with Face ID or a fingerprint.')}</span>}
          multiline
          after={<Navigation />}
          onClick={() => {
            hapticImpact('light')
            void handleSwitchBiometry(true)
          }}
        >
          {t('home.finishSetup.biometry.title', 'Turn on biometrics')}
        </Cell>
      ),
    },
    {
      key: 'deposit',
      done: hasFunds,
      row: (
        <Cell
          key="deposit"
          Component="button"
          type="button"
          className="w-full text-left"
          before={<StepIcon><ArrowDown /></StepIcon>}
          subtitle={<span className="text-ds-text-secondary">{t('home.finishSetup.deposit.description', 'Your TRON address is ready.')}</span>}
          multiline
          after={<Navigation />}
          onClick={() => navigateForward(receivePath('home'))}
        >
          {t('home.finishSetup.deposit.title', 'Receive your first USDT')}
        </Cell>
      ),
    },
  ].filter(s => !!s)

  const open = steps.filter(s => !s.done)
  if (!open.length)
    return null
  const progress = (steps.length - open.length) / steps.length

  return (
    <Section className={className}>
      {[
        <Cell
          key="progress"
          before={<ProgressRing value={progress} size={44} />}
          subtitle={(
            <span className="text-ds-text-secondary">
              {t('home.finishSetup.stepsLeft', { count: open.length, defaultValue_one: '{{count}} step left', defaultValue_other: '{{count}} steps left' })}
            </span>
          )}
        >
          <span className="font-semibold">{t('home.finishSetup.title')}</span>
        </Cell>,
        ...open.map(s => s.row),
      ]}
    </Section>
  )
}
