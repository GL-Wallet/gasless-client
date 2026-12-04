import { useWallet } from '@/entities/wallet'
import {
  SeedPhraseConfirmation,
  useSeedPhrase,
  useWalletSetupStatus,
} from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { celebrate } from '@/shared/lib/celebrate'
import { navigateBack, withPageTransition } from '@/shared/lib/motion'
import { useMainButton } from '@/shared/lib/telegram'
import { Illustration, StepHero } from '@/shared/ui/illustration'
import { ProgressRing } from '@/shared/ui/progress-ring'
import { StepActions } from '@/shared/ui/step-actions'
import { Button, Caption } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { useSetupSteps } from '../useSetupSteps'

/** Out 90 ms, then in 150 ms: the check and the success never overlap. */
const swap = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.15, ease: [0, 0, 0.2, 1] } },
  exit: { opacity: 0, transition: { duration: 0.09, ease: [0.4, 0, 1, 1] } },
} as const

/**
 * Word check (spec 012). Job: "prove to myself the note is right" before the
 * wallet counts as backed up. Telegram's BackButton is hidden here (the check
 * must not be skipped by accident), so "Show the words again" goes back.
 *
 * All words right: the backup is marked done at once (closing the app now
 * keeps it), then a success moment with an animated check and one capsule
 * that leads to the setup checklist, where the ring moves up.
 */
export function SeedPhraseConfirmationPage() {
  const seedPhrase = useSeedPhrase()
  const wallet = useWallet()
  const markBackupDone = useWalletSetupStatus(s => s.markBackupDone)
  const fromHome = new URLSearchParams(useSearch()).get('from') === 'home'

  const { t } = useTranslation()
  const [done, setDone] = useState(false)
  const steps = useSetupSteps()
  const doneCount = steps.filter(s => s.done).length

  useEffect(() => {
    if (!seedPhrase && !done)
      navigate(ROUTES.WALLET_SETUP)
  }, [seedPhrase, done])

  useMainButton(null)

  const confirmedOnce = useRef(false)
  const handleDone = () => {
    if (confirmedOnce.current)
      return
    confirmedOnce.current = true
    if (wallet)
      markBackupDone(wallet.address)
    track('seed_backup_confirmed')
    setDone(true)
    // The success moment: success haptic and one short confetti burst.
    void celebrate()
  }

  const goOn = () => withPageTransition(() => navigate(fromHome ? ROUTES.HOME : `${ROUTES.SETUP_CHECKLIST}?step=backup`))

  return (
    <div className="grid flex-1 grid-cols-1 grid-rows-1">
      <AnimatePresence initial={false} mode="wait">
        {done
          ? (
              <m.div key="done" {...swap} className="col-start-1 row-start-1 flex min-h-0 flex-col">
                {/* Optically at ~42% of the screen: a little above the middle.
                    The check draws itself (the sticker plays once) while the
                    confetti bursts; the progress line points to what is next. */}
                <StepHero
                  center
                  className="!pb-[8svh] !px-6 !pt-0"
                  artNode={<Illustration name="seed-done" size={104} />}
                  artSize={104}
                  title={t('onboarding.seed.doneTitle', 'Phrase backed up')}
                  lead={(
                    <>
                      {t('onboarding.seed.doneLead', 'Keep the paper somewhere safe and private.')}
                      <Caption level="1" Component="span" className="mt-4 flex items-center justify-center gap-2 text-ds-text-secondary">
                        <ProgressRing value={doneCount / steps.length} size={20} bare />
                        {t('onboarding.seed.progress', { defaultValue: '{{done}} of {{total}} setup steps done', done: doneCount, total: steps.length })}
                      </Caption>
                    </>
                  )}
                />
                <StepActions primary={{ label: t('onboarding.seed.continue', 'Continue'), onClick: goOn }} />
              </m.div>
            )
          : (
              <m.div key="check" {...swap} className="col-start-1 row-start-1 flex min-h-0 flex-col">
                {/* A 72 pt sticker and the title at the top; slots, prompt and
                    words sit together in the thumb zone below. */}
                <StepHero
                  art="seed-check"
                  artSize={72}
                  className="!pt-6"
                  title={t('wallet.setup.confirmSeedPhrase.heading')}
                  lead={t('wallet.setup.confirmSeedPhrase.lead')}
                />
                {seedPhrase && (
                  <SeedPhraseConfirmation className="mt-6" seedPhrase={seedPhrase} onDone={handleDone} />
                )}
                <Button mode="plain" size="l" stretched className="gl-pill -mb-2 mt-2" onClick={() => navigateBack()}>
                  {t('onboarding.seed.showAgain', 'Show the words again')}
                </Button>
              </m.div>
            )}
      </AnimatePresence>
    </div>
  )
}
