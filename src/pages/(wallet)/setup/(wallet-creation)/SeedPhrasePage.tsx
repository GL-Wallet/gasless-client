import { Button, Caption, Cell, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { EyeOff, Lock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { SeedPhrase, useSeedPhrase } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { holdBackWhile } from '@/shared/lib/nav-stack'
import { hapticNotify, useMainButton } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { StepHero } from '@/shared/ui/illustration'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { SheetTitle } from '@/shared/ui/modal-header'
import { StepActions } from '@/shared/ui/step-actions'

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
    navigate(fromHome ? ROUTES.HOME : `${ROUTES.SETUP_CHECKLIST}?source=post_create`, { replace: true })
  }

  // "I wrote it down" stays off until the words were shown and had a moment
  // on screen: an accent tint fills the capsule over those 3 s (no raw
  // countdown in the label), then it turns on.
  const [secondsLeft, setSecondsLeft] = useState(WRITE_DELAY_MS / 1000)
  const canContinue = isRevealed && secondsLeft <= 0
  useEffect(() => {
    if (!isRevealed || secondsLeft <= 0)
      return
    const id = setTimeout(setSecondsLeft, 1000, secondsLeft - 1)
    return () => clearTimeout(id)
  }, [isRevealed, secondsLeft])

  const nextLabel = t('wallet.setup.seedPhrase.next')
  const openLater = useCallback(() => {
    hapticNotify('warning')
    setLaterOpen(true)
  }, [])
  // The platform Back control is a way out of this screen too, so it opens the
  // same warning instead of leaving: only "Remind me later" leaves, and the
  // wallet stays flagged as not backed up
  // (onboarding: "the backup cannot be left without the warning").
  useEffect(() => holdBackWhile(() => {
    openLater()
    return true
  }), [openLater])
  const laterLabel = t('onboarding.seed.later', 'Back up later')
  // In-page capsules (Walt), not the native buttons: nothing to hide or
  // re-show around the sheets, so nothing can sit on top of them.
  useMainButton(null)

  return (
    <div className="flex flex-1 flex-col">
      {/* An 80 pt memo sticker and the 28/34 title, 24 pt under the header:
          the card sits in the middle of the screen, not under a void. */}
      {/* The same rhythm as the other steps: a 64 pt sticker 48 pt under the
          header, then the 28 pt title; the 48 pt word rows fill the card. */}
      <StepHero
        art="seedIntro"
        artSize={64}
        className="!pt-[clamp(8px,5svh,48px)] [&>div:first-child]:!mb-4"
        title={t('wallet.setup.seedPhrase.heading')}
        lead={t('onboarding.seed.lead', 'The only way to restore your wallet.')}
      />

      <SeedPhrase
        className="mt-6"
        seedPhrase={seedPhrase}
        revealed={isRevealed}
        onRevealedChange={setIsRevealed}
        concealed={laterOpen || whyOpen}
        hideControl={false}
      />

      {/* One calm row under the card, fixed height: the rule and "Why?" while
          hidden, "Hide words" once shown. The three rules live in the sheet. */}
      <div className="mt-2 flex h-11 items-center justify-center">
        {isRevealed && !laterOpen && !whyOpen
          ? (
              <Button mode="plain" size="s" before={<EyeOff className="size-4" aria-hidden />} onClick={() => setIsRevealed(false)}>
                {t('wallet.setup.seedPhrase.reveal.hide')}
              </Button>
            )
          : (
              <Caption level="1" Component="p" className="flex items-center justify-center gap-1.5 text-center text-ds-text-secondary">
                <Lock aria-hidden className="size-4 shrink-0" />
                {t('onboarding.seed.hint', 'Paper only. Never share it.')}
                <Button mode="plain" size="s" className="!-my-2 !min-w-0 !px-1" onClick={() => setWhyOpen(true)}>
                  {t('onboarding.seed.why', 'Why?')}
                </Button>
              </Caption>
            )}
      </div>

      {/* Two capsules, always the same height: the reason sits inside the
          dimmed one, so nothing under the card ever jumps. */}
      <StepActions
        primary={{
          label: !isRevealed
            ? t('onboarding.seed.revealFirst', 'Reveal the words first')
            : canContinue
              ? nextLabel
              : (
                  <>
                    <span aria-hidden className="gl-pill-fill" style={{ ['--gl-fill-ms' as string]: `${WRITE_DELAY_MS}ms` }} />
                    <span className="relative">{nextLabel}</span>
                  </>
                ),
          onClick: handleContinue,
          disabled: !canContinue,
        }}
        secondary={{ label: laterLabel, onClick: openLater }}
      />

      <FloatingSheet
        className="!bg-ds-surface"
        open={whyOpen}
        onOpenChange={setWhyOpen}
        title={t('onboarding.seed.whyTitle', 'Keep your phrase safe')}
      >
        <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
          <Section className="[&>section]:!m-0">
            {TIPS.map(({ key, emoji, text }) => (
              <Cell
                key={key}
                multiline
                before={<Title level="3" Component="span" aria-hidden>{emoji}</Title>}
              >
                <Subheadline level="1" className="text-ds-text">{t(`onboarding.seed.tip.${key}`, text)}</Subheadline>
              </Cell>
            ))}
          </Section>
          <Button mode="filled" size="l" stretched className="gl-pill" onClick={() => setWhyOpen(false)}>
            {t('onboarding.seed.gotIt', 'Got it')}
          </Button>
        </div>
      </FloatingSheet>

      <FloatingSheet
        className="!bg-ds-surface"
        open={laterOpen}
        onOpenChange={setLaterOpen}
      >
        {/* Walt's warning sheets: a 96 pt sticker, 16 pt to a semibold title,
            8 pt to a 3-line 17 pt body in the hint colour, then two pills:
            "Back up now" filled, the risky choice only tinted. */}
        <div className="flex flex-col items-center px-4 pb-[calc(var(--ds-safe-bottom)+8px)] text-center">
          <Sticker name={STICKER_FOR.securityTip} size={96} />
          <SheetTitle className="mt-4">
            <Title level="2" weight="2" Component="span" className="text-ds-text">{t('onboarding.seed.laterTitle', 'Back up later?')}</Title>
          </SheetTitle>
          <Text Component="p" className="mt-2 max-w-[32ch] text-balance text-ds-text-secondary">
            {t('onboarding.seed.laterText2', 'Lose your Telegram account or passcode before you back up, and the money is gone. We’ll remind you on Home.')}
          </Text>
          <div className="mt-6 flex w-full flex-col items-center gap-2">
            <Button mode="filled" size="l" stretched className="gl-pill gl-pill--filled" onClick={() => setLaterOpen(false)}>
              {t('onboarding.seed.backUpNow', 'Back up now')}
            </Button>
            <Button mode="bezeled" size="l" stretched className="gl-pill gl-pill--tinted" onClick={backUpLater}>
              {t('onboarding.seed.laterConfirm', 'Remind me later')}
            </Button>
          </div>
        </div>
      </FloatingSheet>
    </div>
  )
}
