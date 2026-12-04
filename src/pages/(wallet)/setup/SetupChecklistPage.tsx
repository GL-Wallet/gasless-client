import { useWallet, useWalletStore } from '@/entities/wallet'
import { AddToHomePrompt, isFreshSetup, useAddToHomePrompt } from '@/features/add-to-home'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { EASE_IOS, navigateForward, SPRING } from '@/shared/lib/motion'
import { useMainButton } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { StepActions } from '@/shared/ui/step-actions'
import { StepStatusIcon } from '@/shared/ui/step-status-icon'
import { Cell, Navigation, Section, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { useSetupSteps } from './useSetupSteps'

/**
 * End of setup (Walt "Finish setup", spec 012 round 1). Job: "is my wallet
 * safe and ready, and what's left?" A 130 pt 270-degree gauge that sweeps up
 * from the previous step's progress, a two-line 28 pt title,
 * then every step: done ones with a green check, open ones tappable. The one
 * capsule leads to the most useful next thing, funding the wallet.
 * Home keeps the same progress as a row (HomeFinishSetup) that opens this page.
 */
export function SetupChecklistPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const fetchWalletBalances = useWalletStore(s => s.fetchWalletBalances)
  const steps = useSetupSteps()
  const params = new URLSearchParams(useSearch())
  const rawSource = params.get('source')
  const source = rawSource === 'post_import' ? 'post_import' : 'post_create'
  // Arrived right after finishing a step: the gauge sweeps up from before it.
  const justDone = params.get('step')
  // The one-time Home Screen sheet right after creating or importing the wallet.
  const homePrompt = useAddToHomePrompt({ confirmed: isFreshSetup(rawSource) })
  const hasUsdt = wallet.balances.USDT > 0

  useEffect(() => {
    track('setup_checklist_viewed', { source })
    void fetchWalletBalances(wallet.address)
    // The next screen is usually Receive (a lazy chunk): fetch it now.
    void import('@/pages/(wallet)/receive/ReceivePage')
  }, [fetchWalletBalances, wallet.address, source])

  useMainButton(null)

  const doneCount = steps.filter(s => s.done).length
  const allDone = doneCount === steps.length
  const previous = justDone && steps.some(s => s.key === justDone && s.done) ? (doneCount - 1) / steps.length : 0

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col items-center gap-5 px-2 pt-6 text-center">
        {allDone
          ? (
              // Setup complete: the trophy pops in (M6) and plays once, then rests.
              <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop} className="flex size-[120px] items-center justify-center">
                <Sticker name={STICKER_FOR.walletReady} size={120} loop="once" />
              </m.div>
            )
          : <ProgressRing gauge value={doneCount / steps.length} from={previous} size={110} />}
        <Title level="1" weight="1" Component="h1" className="max-w-[16ch] text-balance text-ds-text">
          {allDone
            ? t('setup.checklist.titleDone', 'Your wallet is ready')
            : t('setup.checklist.title2', 'Finish setup to keep your wallet safe')}
        </Title>
      </div>

      {/* Walt: a sentence-case 15 pt hint header 8 pt over the card; separators
          start at the text (58 pt), not under the icons. The divider class is
          TGUI 2.1.13's Section divider. */}
      <Subheadline level="1" Component="h2" className="mt-12 block px-4 pb-2 text-ds-text-secondary">
        {t('setup.checklist.remaining', 'Remaining steps')}
      </Subheadline>
      <Section className="relative z-[1] [&_.tgui-a6d406c4dc060899]:!ml-[72px]">
        {steps.map((step, i) => (
          <m.div
            key={step.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.2 + i * 0.05, ease: EASE_IOS }}
          >
            <Cell
              Component={step.done ? 'div' : 'button'}
              // One fill for every row (done rows are divs, open ones buttons).
              className="min-h-[59px] w-full !bg-transparent text-left"
              before={<StepStatusIcon size="l" done={step.done} icon={step.icon} />}
              after={step.done ? undefined : <Navigation />}
              onClick={step.done ? undefined : step.onOpen}
            >
              {/* Done: the hint colour, not opacity, so the green check keeps full colour. */}
              <span className={step.done ? 'text-ds-text-secondary' : 'text-ds-text'}>{step.title}</span>
            </Cell>
          </m.div>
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
