import { useWallet } from '@/entities/wallet'
import {
  SeedPhraseConfirmation,
  useSeedPhrase,
  useWalletSetupStatus,
} from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateBack, withPageTransition } from '@/shared/lib/motion'
import { StepHero } from '@/shared/ui/illustration'
import { Button } from '@telegram-apps/telegram-ui'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

/** How long the "Phrase backed up" moment stays before the checklist. */
const DONE_HOLD_MS = 900

/**
 * Word check (spec 012). Job: "prove to myself the note is right" before the
 * wallet counts as backed up. Telegram's BackButton is hidden here (the check
 * must not be skipped by accident), so "Show the words again" goes back.
 */
export function SeedPhraseConfirmationPage() {
  const seedPhrase = useSeedPhrase()
  const wallet = useWallet()
  const markBackupDone = useWalletSetupStatus(s => s.markBackupDone)
  const fromHome = new URLSearchParams(useSearch()).get('from') === 'home'

  const { t } = useTranslation()
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!seedPhrase)
      navigate(ROUTES.WALLET_SETUP)
  }, [seedPhrase])

  const confirmedOnce = useRef(false)
  const handleConfirmed = () => {
    if (confirmedOnce.current)
      return
    confirmedOnce.current = true
    if (wallet)
      markBackupDone(wallet.address)
    track('seed_backup_confirmed')
    withPageTransition(() => navigate(fromHome ? ROUTES.HOME : `${ROUTES.SETUP_CHECKLIST}?source=post_create`))
  }

  // All words right: hold the success for a beat, then move on by itself
  // (Walt never parks the user on a lone "done" screen). The backup counts as
  // done only here, after the check, exactly as with the button.
  useEffect(() => {
    if (!done)
      return
    const timer = setTimeout(handleConfirmed, DONE_HOLD_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  return (
    <div className="flex flex-1 flex-col gap-6">
      <StepHero
        center={done}
        art={done ? 'seedCheckSuccess' : 'seedReveal'}
        playKey={done ? 1 : 0}
        title={done ? t('onboarding.seed.doneTitle', 'Phrase backed up') : t('wallet.setup.confirmSeedPhrase.heading')}
        lead={done ? t('onboarding.seed.doneLead', 'Keep the paper somewhere safe and private.') : t('wallet.setup.confirmSeedPhrase.lead')}
      />

      {seedPhrase && (
        <SeedPhraseConfirmation seedPhrase={seedPhrase} onConfirmed={handleConfirmed} onDone={() => setDone(true)} />
      )}

      {!done && (
        <Button mode="plain" size="l" stretched className="gl-pill mt-auto" onClick={() => navigateBack()}>
          {t('onboarding.seed.showAgain', 'Show the words again')}
        </Button>
      )}
    </div>
  )
}
