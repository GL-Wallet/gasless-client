import { SeedPhrase, useSeedPhrase } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { getTguiPlatform, hapticNotify, useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { StepHero } from '@/shared/ui/illustration'
import { ModalHeader, ModalScrim } from '@/shared/ui/modal-header'
import { Button, Cell, Modal, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

// Short tips, one line each where they fit (owner: compact and calm).
const TIPS = [
  { key: 'paper', emoji: '\u270D\uFE0F', text: 'Write it on paper, in this order.' },
  { key: 'noShare', emoji: '\u{1F6AB}', text: 'Never share it. Whoever has it owns the funds.' },
  { key: 'noRecovery', emoji: '\u{1F512}', text: 'If it’s lost, no one can restore it, us included.' },
] as const

/** "I wrote it down" unlocks this long after the reveal: time to actually write. */
const WRITE_DELAY_MS = 3000

/**
 * Recovery phrase backup (spec 012). Job: "make sure I can get my money back if
 * I lose this phone". The words stay out of the DOM until revealed (sprint1);
 * "I wrote it down" unlocks after the reveal and leads to the word check.
 *
 * "Back up later" is allowed because the wallet stays flagged: setupStatus keeps
 * backup 'pending' (set when the wallet was created) and Home's "Finish setting
 * up" card leads back here until the check is done.
 */
export function SeedPhrasePage() {
  const [isRevealed, setIsRevealed] = useState(false)
  const [laterOpen, setLaterOpen] = useState(false)
  const [whyOpen, setWhyOpen] = useState(false)
  const { t } = useTranslation()
  const seedPhrase = useSeedPhrase()
  const search = useSearch()
  const fromHome = new URLSearchParams(search).get('from') === 'home'

  const handleContinue = () => {
    // Keep ?from=home so the confirmation knows where to return.
    navigateForward(`${ROUTES.SEED_PHRASE_CONFIRMATION}${search ? `?${search}` : ''}`)
  }

  const backUpLater = () => {
    setLaterOpen(false)
    navigate(fromHome ? ROUTES.HOME : `${ROUTES.WALLET_CREATION_SUCCESS}?source=post_create`, { replace: true })
  }

  // "I wrote it down" stays disabled (native disabled style) until the words
  // were shown and had a moment on screen.
  const [canContinue, setCanContinue] = useState(false)
  useEffect(() => {
    if (!isRevealed || canContinue)
      return
    const id = setTimeout(setCanContinue, WRITE_DELAY_MS, true)
    return () => clearTimeout(id)
  }, [isRevealed, canContinue])

  const nextLabel = t('wallet.setup.seedPhrase.next')
  const onNext = handleContinue
  const isNative = useMainButton({
    text: nextLabel,
    onClick: onNext,
    enabled: canContinue,
    // The sheet has its own buttons; the native one would sit over it.
    visible: !laterOpen && !whyOpen,
  })
  const openLater = () => {
    hapticNotify('warning')
    setLaterOpen(true)
  }
  // The way out stays in reach on small screens: under the MainButton, as in Walt.
  const laterLabel = t('onboarding.seed.later', 'Back up later')
  const isNativeLater = useSecondaryButton(
    isNative ? { text: laterLabel, onClick: openLater, visible: !laterOpen && !whyOpen, position: 'bottom' } : null,
  )

  return (
    <div className="flex flex-1 flex-col gap-4">
      <StepHero
        art="seed-backup"
        compact
        className="!pt-2"
        title={t('wallet.setup.seedPhrase.heading')}
        lead={t('onboarding.seed.lead', 'The only way to restore your wallet.')}
      />

      <SeedPhrase
        seedPhrase={seedPhrase}
        revealed={isRevealed}
        onRevealedChange={setIsRevealed}
        concealed={laterOpen || whyOpen}
      />

      {/* One calm line under the grid; the three rules live in the "Why?" sheet. */}
      <p className="-mt-2 flex items-center justify-center gap-1.5 text-center text-subhead text-ds-text-secondary">
        <span aria-hidden>{'\u270D\uFE0F'}</span>
        {t('onboarding.seed.hint', 'Paper only. Never share it.')}
        <button
          type="button"
          onClick={() => setWhyOpen(true)}
          className="-my-3 min-h-11 px-1 font-medium text-ds-link-strong outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
        >
          {t('onboarding.seed.why', 'Why?')}
        </button>
      </p>

      <Modal
        className="!bg-ds-surface"
        overlayComponent={<ModalScrim />}
        open={whyOpen}
        onOpenChange={setWhyOpen}
        header={<ModalHeader>{t('onboarding.seed.whyTitle', 'Keep your phrase safe')}</ModalHeader>}
      >
        <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
          <Section className="[&>section]:!m-0">
            {TIPS.map(({ key, emoji, text }) => (
              <Cell
                key={key}
                multiline
                before={<span aria-hidden className="text-[22px] leading-none">{emoji}</span>}
              >
                <Subheadline level="1" className="text-ds-text">{t(`onboarding.seed.tip.${key}`, text)}</Subheadline>
              </Cell>
            ))}
          </Section>
          <Button mode="filled" size="l" stretched className="!flex-none" onClick={() => setWhyOpen(false)}>
            {t('onboarding.seed.gotIt', 'Got it')}
          </Button>
        </div>
      </Modal>

      <div className="mt-auto flex flex-col gap-1">
        {!isNative && (
          <Button mode="filled" size="l" stretched className="!flex-none" disabled={!canContinue} onClick={onNext}>{nextLabel}</Button>
        )}
        {!isNativeLater && (
          <Button mode="plain" size="l" stretched className="!flex-none" onClick={openLater}>
            {laterLabel}
          </Button>
        )}
      </div>

      <Modal
        className="!bg-ds-surface"
        overlayComponent={<ModalScrim />}
        open={laterOpen}
        onOpenChange={setLaterOpen}
        header={<ModalHeader>{t('onboarding.seed.laterTitle', 'Back up later?')}</ModalHeader>}
      >
        <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2">
          <p className={cn('text-subhead text-ds-text-secondary', getTguiPlatform() === 'ios' && 'text-center')}>
            {t('onboarding.seed.laterText', 'If you lose this phone or your Telegram account before you back up, the money in this wallet is gone. We’ll remind you on Home.')}
          </p>
          <Button mode="filled" size="l" stretched className="!flex-none" onClick={() => setLaterOpen(false)}>
            {t('onboarding.seed.backUpNow', 'Back up now')}
          </Button>
          <Button mode="gray" size="l" stretched className="!flex-none" onClick={backUpLater}>
            {t('onboarding.seed.laterConfirm', 'Remind me later')}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
