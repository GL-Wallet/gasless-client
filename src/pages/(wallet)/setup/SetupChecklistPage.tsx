import { isMnemonicWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { AddToHomePrompt, isFreshSetup, useAddToHome, useAddToHomePrompt } from '@/features/add-to-home'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { useWalletSetupEntry } from '@/features/wallet-setup'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, useMainButton } from '@/shared/lib/telegram'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { StepActions } from '@/shared/ui/step-actions'
import { StepStatusIcon } from '@/shared/ui/step-status-icon'
import { Cell, Navigation, Section, Title } from '@telegram-apps/telegram-ui'
import { ArrowDown, Fingerprint, ShieldCheck, Smartphone } from 'lucide-react'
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
 * safe and ready, and what's left?" A 104 pt progress ring, a two-line title,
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
  const rawSource = new URLSearchParams(useSearch()).get('source')
  const source = rawSource === 'post_import' ? 'post_import' : 'post_create'
  // Home screen shortcut: a step where the client supports it, and the
  // one-time sheet right after creating or importing the wallet.
  const home = useAddToHome()
  const homePrompt = useAddToHomePrompt({ confirmed: isFreshSetup(rawSource) })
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
  const doneCount = steps.filter(s => s.done).length
  const allDone = doneCount === steps.length

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col items-center gap-6 px-2 pt-[clamp(8px,4svh,32px)] text-center">
        <ProgressRing value={doneCount / steps.length} size={104} arc />
        <Title level="1" weight="1" Component="h1" className="max-w-[18ch] text-balance text-ds-text">
          {allDone
            ? t('setup.checklist.titleDone', 'Your wallet is ready')
            : t('setup.checklist.title', 'Finish setup to keep your wallet safe')}
        </Title>
      </div>

      <Section
        className="walt-hairlines walt-hairlines--check mt-8 [&>section]:!m-0"
        header={<Section.Header large={false}>{t('setup.checklist.header', 'Setup steps')}</Section.Header>}
      >
        {steps.map(step => (
          <Cell
            key={step.key}
            Component={step.done ? 'div' : 'button'}
            // One fill for every row (done rows are divs, open ones buttons).
            className="w-full !bg-transparent text-left"
            before={<StepStatusIcon done={step.done} icon={step.icon} />}
            after={step.done ? undefined : <Navigation />}
            onClick={step.done ? undefined : step.onOpen}
          >
            <span className={step.done ? 'text-ds-text-tertiary' : 'text-ds-text'}>{step.title}</span>
          </Cell>
        ))}
      </Section>

      <StepActions
        wide
        primary={hasUsdt
          ? { label: t('setup.checklist.open', 'Open wallet'), onClick: () => navigateForward(ROUTES.HOME) }
          : { label: t('home.empty.button', 'Receive USDT'), onClick: () => navigateForward(receivePath('home')) }}
        link={hasUsdt ? undefined : { label: t('setup.checklist.later', 'Go to wallet'), onClick: () => navigateForward(ROUTES.HOME) }}
      />
      <AddToHomePrompt {...homePrompt} />
    </div>
  )
}
