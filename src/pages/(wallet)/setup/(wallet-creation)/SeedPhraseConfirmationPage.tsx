import { useWallet } from '@/entities/wallet'
import {
  SeedPhraseConfirmation,
  useSeedPhrase,
  useWalletSetupStatus,
} from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateBack } from '@/shared/lib/motion'
import { StepHero } from '@/shared/ui/illustration'
import { Button } from '@telegram-apps/telegram-ui'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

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
    navigate(
      fromHome
        ? ROUTES.HOME
        : `${ROUTES.WALLET_CREATION_SUCCESS}?source=post_create`,
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <StepHero
        compact={!done}
        center={done}
        className={done ? undefined : '!pt-2'}
        art={done ? 'seedCheckSuccess' : 'seedReveal'}
        playKey={done ? 1 : 0}
        title={done ? t('onboarding.seed.doneTitle', 'Phrase backed up') : t('wallet.setup.confirmSeedPhrase.heading')}
        lead={done ? t('onboarding.seed.doneLead', 'Keep the paper somewhere safe and private.') : t('wallet.setup.confirmSeedPhrase.lead')}
      />

      {seedPhrase && (
        <SeedPhraseConfirmation seedPhrase={seedPhrase} onConfirmed={handleConfirmed} onDone={() => setDone(true)} />
      )}

      {!done && (
        <Button mode="plain" size="l" stretched className="!flex-none" onClick={() => navigateBack()}>
          {t('onboarding.seed.showAgain', 'Show the words again')}
        </Button>
      )}
    </div>
  )
}
