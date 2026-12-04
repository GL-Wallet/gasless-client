import type { PropsWithClassname } from '@/shared/types/react'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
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
 * biometrics, first deposit), and a tap starts it. "Wallet created" and
 * "Passcode set" count as done. Gone when all are done.
 */
export function HomeFinishSetup({
  backupPending,
  hasFunds,
  className,
}: PropsWithClassname<{ backupPending: boolean, hasFunds: boolean }>) {
  const { isBiometryAvailable, isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const { t } = useTranslation()

  const steps = [
    { key: 'created', done: true },
    { key: 'passcode', done: true },
    {
      key: 'backup',
      done: !backupPending,
      title: t('home.finishSetup.backup.title'),
      run: () => navigateForward(`${ROUTES.SEED_PHRASE}?from=home`),
    },
    // Only a step when this device has biometrics (never a step the user cannot finish).
    isBiometryAvailable && {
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
        className="w-full text-left"
        before={<ProgressRing value={progress} size={48} />}
        subtitle={(
          <>
            {next.title}
            <span className="sr-only">
              {'. '}
              {t('home.finishSetup.stepsLeft', { count: open.length, defaultValue_one: '{{count}} step left', defaultValue_other: '{{count}} steps left' })}
            </span>
          </>
        )}
        after={<Navigation />}
        onClick={() => {
          hapticImpact('light')
          next.run?.()
        }}
      >
        <Text weight="2">{t('home.finishSetup.title')}</Text>
      </Cell>
    </Section>
  )
}
