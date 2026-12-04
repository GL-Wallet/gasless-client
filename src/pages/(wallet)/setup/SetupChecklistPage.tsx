import { useWallet, useWalletStore } from '@/entities/wallet'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { useWalletSetupEntry } from '@/features/wallet-setup'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, useMainButton } from '@/shared/lib/telegram'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { StepActions } from '@/shared/ui/step-actions'
import { StepStatusIcon } from '@/shared/ui/step-status-icon'
import { Cell, Navigation, Section, Text, Title } from '@telegram-apps/telegram-ui'
import { ArrowDown, Fingerprint, ShieldCheck } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'

interface Step {
  key: string
  title: string
  done: boolean
  icon?: React.ReactNode
  onOpen?: () => void
}

/**
 * End of setup (Walt "Finish setup", spec 012 round 1). Job: "is my wallet
 * safe and ready, and what's left?" A 120 pt 270-degree gauge that sweeps up
 * from the previous step's progress, a two-line 28 pt title,
 * then every step: done ones with a green check, open ones tappable. The one
 * capsule leads to the most useful next thing, funding the wallet.
 * Home keeps the same progress as a row (HomeFinishSetup) that opens this page.
 */
export function SetupChecklistPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const fetchWalletBalances = useWalletStore(s => s.fetchWalletBalances)
  const { entry } = useWalletSetupEntry(wallet.address)
  const { isBiometryAvailable, isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const params = new URLSearchParams(useSearch())
  const source = params.get('source') === 'post_import' ? 'post_import' : 'post_create'
  // Arrived right after finishing a step: the gauge sweeps up from before it.
  const justDone = params.get('step')
  const hasUsdt = wallet.balances.USDT > 0

  useEffect(() => {
    track('setup_checklist_viewed', { source })
    void fetchWalletBalances(wallet.address)
    // The next screen is usually Receive (a lazy chunk): fetch it now.
    void import('@/pages/(wallet)/receive/ReceivePage')
  }, [fetchWalletBalances, wallet.address, source])

  useMainButton(null)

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
    ...(isBiometryAvailable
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
  ]
  const doneCount = steps.filter(s => s.done).length
  const allDone = doneCount === steps.length
  const previous = justDone && steps.some(s => s.key === justDone && s.done) ? (doneCount - 1) / steps.length : 0

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col items-center gap-5 px-2 pt-[clamp(24px,6svh,56px)] text-center">
        <ProgressRing gauge value={doneCount / steps.length} from={previous} size={120} />
        <Title level="1" weight="1" Component="h1" className="max-w-[16ch] text-balance text-ds-text">
          {allDone
            ? t('setup.checklist.titleDone', 'Your wallet is ready')
            : t('setup.checklist.title2', 'Finish setup to keep your wallet safe')}
        </Title>
      </div>

      {/* Walt: a sentence-case 17 pt header 16 pt over the card; separators
          start at the text (72 pt), not under the icons. The divider class is
          TGUI 2.1.13's Section divider. */}
      <Text weight="2" Component="h2" className="mt-8 block px-4 pb-2 text-ds-text-secondary">
        {t('setup.checklist.remaining', 'Remaining steps')}
      </Text>
      <Section className="[&_.tgui-a6d406c4dc060899]:!ml-[72px]">
        {steps.map(step => (
          <Cell
            key={step.key}
            Component={step.done ? 'div' : 'button'}
            className="w-full text-left"
            before={<StepStatusIcon done={step.done} icon={step.icon} />}
            after={step.done ? undefined : <Navigation />}
            onClick={step.done ? undefined : step.onOpen}
          >
            <span className={step.done ? 'text-ds-text-tertiary' : 'text-ds-text'}>{step.title}</span>
          </Cell>
        ))}
      </Section>

      <StepActions
        primary={hasUsdt
          ? { label: t('setup.checklist.open', 'Open wallet'), onClick: () => navigateForward(ROUTES.HOME) }
          : { label: t('home.empty.button', 'Receive USDT'), onClick: () => navigateForward(receivePath('home')) }}
        link={hasUsdt ? undefined : { label: t('setup.checklist.later', 'Go to wallet'), onClick: () => navigateForward(ROUTES.HOME) }}
      />
    </div>
  )
}
