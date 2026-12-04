import { LINKS } from '@/shared/config/links'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { getErrorInfo } from '@/shared/lib/api-error'
import { SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, openExternalLink, setHeaderColor, shareURL } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { ErrorState } from '@/shared/ui/error-state'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ActionPill, ActionRound, InsetSection, NavCell, NumberedCell, SettingsIcon } from '@/shared/ui/walt'
import { formatUsd } from '@/widgets/wallet-home'
import NumberFlow from '@number-flow/react'
import { Cell, LargeTitle, Skeleton, Subheadline, Tappable, Text } from '@telegram-apps/telegram-ui'
import { Check, Copy, Forward, Gift } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { REFERRAL_PERCENT } from '../model/constants'
import { referralShareUrl, REWARDS_HERO_TOP, TOP_INSET } from './RewardsHero'
import { useFaqItems } from './RewardsSections'

const TRX_DIGITS = { minimumFractionDigits: 0, maximumFractionDigits: 2 } as const

interface ClaimCardProps {
  toClaim: number | undefined
  minClaim: number | undefined
  /** USD price of 1 TRX, for the "≈ $" line. */
  trxUsd: number | undefined
  loading: boolean
  loadError?: unknown
  onRetryLoad: () => void
  claimError?: unknown
  claiming: boolean
  /** Resolves true once the reward was paid out. */
  onClaim: () => Promise<boolean>
}

/**
 * Active referrer header (owner 2026-12-04, rewards first): a compact card in the
 * Rewards hero gradient, "Available to claim" over the rolling amount and its
 * dollar value, the white Claim pill (or why it is off: "From 5 TRX"). A claim
 * pops the party sticker, fires the confetti once and rolls the amount to 0.
 */
export function RewardsClaimCard({ toClaim, minClaim, trxUsd, loading, loadError, onRetryLoad, claimError, claiming, onClaim }: ClaimCardProps) {
  const { t, i18n } = useTranslation()
  const [popKey, setPopKey] = useState(0)
  const [claimed, setClaimed] = useState<number>()
  const hasMin = minClaim !== undefined && minClaim > 0
  const canClaim = toClaim !== undefined && hasMin && toClaim > 0 && toClaim >= minClaim!
  const trx = (v: number) => new Intl.NumberFormat(i18n.language, TRX_DIGITS).format(v)

  // The band runs up under Telegram's header: paint the header the same colour, restore on leave.
  useEffect(() => {
    setHeaderColor(REWARDS_HERO_TOP)
    return () => setHeaderColor(null)
  }, [])

  if (loadError) {
    return (
      <ErrorPlaceholder
        title={t('referral.state.loadErrorTitle', 'Couldn\'t load your reward')}
        description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
        error={getErrorInfo(loadError)}
        onRetry={onRetryLoad}
      />
    )
  }

  const claim = async () => {
    const amount = toClaim
    // The page celebrates (confetti, toast); here the sticker pops if the card stays.
    if (await onClaim()) {
      setClaimed(amount)
      setPopKey(k => k + 1)
    }
  }

  const label = canClaim || claiming
    ? t('rewards.claimShort', 'Claim')
    : hasMin && !loading
      ? t('rewards.claimFrom', { defaultValue: 'Claim from {{min}} TRX', min: trx(minClaim!) })
      : t('rewards.claimShort', 'Claim')

  return (
    <section aria-labelledby="rewards-claim-title" className="flex flex-col gap-3">
      {/* Owner 2026-12-04: the same full-bleed band as the new-referrer hero (under
          Telegram's header, fading into the page), with the claim in it. */}
      <header
        className="walt-hero walt-hero--referral walt-hero--claim -mx-4"
        style={{ marginTop: `calc(-1 * ${TOP_INSET})`, paddingTop: `calc(${TOP_INSET} + 16px)` }}
        data-testid="rewards-claim-card"
      >
        <div className="flex flex-col items-center px-6 text-center">
          <m.span
            key={popKey}
            aria-hidden
            initial={popKey ? { scale: 0.6, rotate: -12 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={SPRING.pop}
          >
            <Sticker name={STICKER_FOR.rewardEarned} size={120} loop={popKey ? 'once' : undefined} />
          </m.span>
          <Subheadline level="1" Component="h1" id="rewards-claim-title" className="walt-claim-card__hint mt-4">
            {t('rewards.claimAvailable', 'Available to claim')}
          </Subheadline>
          {loading
            ? <Skeleton visible className="mt-1 w-40 overflow-hidden rounded-icon"><span className="walt-amount walt-amount--l">0.0 TRX</span></Skeleton>
            : (
                <LargeTitle Component="p" className="walt-amount walt-amount--l walt-claim-card__amount tabular mt-1 flex items-baseline justify-center gap-2" aria-live="polite" data-testid="rewards-claim-amount" data-value={toClaim}>
                  <NumberFlow value={toClaim ?? 0} locales={i18n.language} format={TRX_DIGITS} />
                  <span className="walt-claim-card__unit">TRX</span>
                </LargeTitle>
              )}
          <Subheadline level="1" Component="p" className="walt-claim-card__hint tabular min-h-5">
            {claimed !== undefined
              ? t('rewards.claimedNote', { defaultValue: '{{amount}} TRX sent to this wallet', amount: trx(claimed) })
              : toClaim !== undefined && trxUsd !== undefined ? `≈ ${formatUsd(toClaim * trxUsd, i18n.language)}` : ''}
          </Subheadline>
          <ActionPill
            tone="white"
            className="walt-pill--claim mt-6"
            disabled={!canClaim || loading}
            loading={claiming}
            onClick={() => void claim()}
            data-testid="rewards-claim"
          >
            {label}
          </ActionPill>
          {!canClaim && !loading && hasMin && claimed === undefined && (
            <Subheadline level="2" Component="p" className="walt-claim-card__hint mt-2">
              {t('rewards.claimBelowMin', 'Rewards add up each time your friends send USDT.')}
            </Subheadline>
          )}
        </div>
      </header>
      {claimError !== undefined && claimError !== null && (
        <ErrorState
          title={t('referral.state.claimErrorTitle', 'Couldn\'t claim the reward')}
          error={getErrorInfo(claimError)}
        />
      )}
    </section>
  )
}

function Tile({ label, value, loading, suffix, testId }: { label: string, value: number | undefined, loading: boolean, suffix?: string, testId: string }) {
  const { i18n } = useTranslation()
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-card bg-tg-section px-3 py-3" data-testid={testId} data-value={value}>
      {/* One fixed line for the skeleton and the number: the swap moves nothing below. */}
      <div className="flex h-[22px] items-center">
        {loading
          ? <Skeleton visible className="w-14 overflow-hidden rounded-icon"><Text weight="2">00</Text></Skeleton>
          : (
              <Text weight="2" className="tabular truncate text-ds-text">
                {value === undefined
                  ? '—'
                  : <NumberFlow value={value} locales={i18n.language} format={TRX_DIGITS} suffix={suffix ? ` ${suffix}` : undefined} />}
              </Text>
            )}
      </div>
      <Subheadline level="1" className="text-balance leading-5 text-ds-text-secondary">{label}</Subheadline>
    </div>
  )
}

/** Three small numbers under the claim card: friends invited, earned in total, joined this month. */
export function RewardsTiles({ invited, earned, earnedPartial, thisMonth, loading, progress }: {
  invited: number | undefined
  earned: number | undefined
  earnedPartial: boolean
  thisMonth: number | undefined
  /** Below the server's minimum: "3.2 of 5 TRX to your first claim". */
  progress?: { have: number, min: number, first: boolean }
  loading: { invited: boolean, earned: boolean, thisMonth: boolean }
}) {
  const { t, i18n } = useTranslation()
  const fmt = (v: number) => new Intl.NumberFormat(i18n.language, TRX_DIGITS).format(v)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2" role="group" aria-label={t('rewards.stats.label', 'Your rewards')}>
        <Tile testId="rewards-tile-invited" label={t('rewards.tiles.invited', 'Friends')} value={invited} loading={loading.invited} />
        <Tile testId="rewards-tile-earned" label={earnedPartial ? t('rewards.tiles.earnedAtLeast', 'Earned, at least') : t('rewards.tiles.earned', 'Earned')} value={earned} suffix="TRX" loading={loading.earned} />
        <Tile testId="rewards-tile-month" label={t('rewards.tiles.thisMonth', 'New this month')} value={thisMonth} loading={loading.thisMonth} />
      </div>
      {progress && (
        <Subheadline level="2" Component="p" className="tabular px-1 text-center text-ds-text-secondary" data-testid="rewards-progress">
          {progress.first
            ? t('rewards.progressFirst', { defaultValue: '{{have}} of {{min}} TRX to your first claim', have: fmt(progress.have), min: fmt(progress.min) })
            : t('rewards.progressNext', { defaultValue: '{{have}} of {{min}} TRX to your next claim', have: fmt(progress.have), min: fmt(progress.min) })}
        </Subheadline>
      )}
    </div>
  )
}

/** The invite link as a pill field (tap copies), the copy circle and the Share pill. */
export function RewardsShareRow({ userId }: { userId: string | undefined }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  const url = referralShareUrl(userId)
  const ready = !!userId
  const shown = url.replace(/^https?:\/\//, '')
  const onCopy = async () => {
    if (!ready)
      return
    await copy(url, 2000)
    hapticNotify('success')
    toast.success(t('rewards.linkCopied', 'Invite link copied'), { id: 'rewards-link-copied' })
  }
  return (
    <InsetSection header={t('rewards.inviteMore', 'Invite more friends')}>
      <div className="flex items-center gap-2 p-3">
        <Tappable
          Component="button"
          type="button"
          onClick={() => void onCopy()}
          aria-label={t('rewards.copyLink', 'Copy invite link')}
          className="flex h-11 min-w-0 flex-1 items-center rounded-pill bg-ds-fill px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
          data-testid="rewards-link"
        >
          <Subheadline level="1" Component="span" className="truncate text-ds-text-secondary">{shown}</Subheadline>
        </Tappable>
        <ActionRound
          className="!size-11"
          label={isCopied ? t('rewards.linkCopied', 'Invite link copied') : t('rewards.copyLink', 'Copy invite link')}
          onClick={ready ? () => void onCopy() : undefined}
        >
          {isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
        </ActionRound>
        <ActionPill
          stretched={false}
          className="walt-pill--share !h-11 shrink-0 !px-4"
          disabled={!ready}
          before={<Forward className="size-5" fill="currentColor" aria-hidden />}
          onClick={() => shareURL(url, t('referral.shareText', 'Join Gasless Wallet - a decentralized wallet on Tron that reduces gas fees by up to 50%'))}
        >
          {t('rewards.shareShort', 'Share')}
        </ActionPill>
      </div>
    </InsetSection>
  )
}

/**
 * "How rewards work ›": for someone who already earns, the explanation folds into
 * one row; the sheet holds the three steps and the FAQ answers.
 */
export function RewardsHowRow({ minClaim }: { minClaim: number | undefined }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const items = useFaqItems(minClaim)
  const terms = LINKS.referralTerms
  return (
    <>
      <InsetSection>
        <NavCell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon color="green"><Gift /></SettingsIcon>}
          onClick={() => {
            hapticImpact('light')
            setOpen(true)
          }}
          data-testid="rewards-how"
        >
          {t('rewards.howRow', 'How rewards work')}
        </NavCell>
        {terms
          ? (
              <NavCell Component="button" type="button" className="w-full text-left" onClick={() => openExternalLink(terms)}>
                <span className="text-ds-link-strong">{t('rewards.terms', 'Referral program terms')}</span>
              </NavCell>
            )
          : null}
      </InsetSection>
      <FloatingSheet
        open={open}
        onOpenChange={setOpen}
        title={t('rewards.howRow', 'How rewards work')}
        actions={{ primary: { label: t('rewards.faq.gotIt', 'Got it'), onClick: () => setOpen(false) } }}
      >
        <div className="walt-rewards walt-rewards--sheet flex flex-col pb-4 [&>section]:!m-0" data-testid="rewards-how-sheet">
          <HowSteps minClaim={minClaim} />
          {items.map(it => (
            <InsetSection key={it.q} header={it.q}>
              {it.rows.map(r => (
                <Cell
                  key={r.title}
                  multiline
                  before={<SettingsIcon color={r.tone}>{r.icon}</SettingsIcon>}
                  subtitle={<span className="text-ds-text-secondary">{r.text}</span>}
                >
                  {r.title}
                </Cell>
              ))}
            </InsetSection>
          ))}
        </div>
      </FloatingSheet>
    </>
  )
}

/** The 3 steps, compact, for the sheet. */
function HowSteps({ minClaim }: { minClaim: number | undefined }) {
  const { t, i18n } = useTranslation()
  const min = minClaim ? new Intl.NumberFormat(i18n.language, TRX_DIGITS).format(minClaim) : undefined
  const sub = (text: string) => <Subheadline level="1" Component="span" className="text-ds-text-secondary">{text}</Subheadline>
  return (
    <InsetSection header={t('rewards.steps.title', 'How it works')} className="walt-steps">
      <NumberedCell n={1} title={t('rewards.steps.share', 'Share your link')} subtitle={sub(t('rewards.steps.shareText', 'A friend opens Gasless from it and creates a wallet'))} />
      <NumberedCell n={2} title={t('rewards.steps.send', 'Your friend sends USDT')} subtitle={sub(t('rewards.steps.sendText', 'Each transfer pays a fee in TRX'))} />
      <NumberedCell
        icon={<Gift className="size-[22px]" aria-hidden />}
        title={t('rewards.steps.earn', { defaultValue: 'You get {{percent}}% of that fee', percent: REFERRAL_PERCENT })}
        subtitle={sub(min
          ? t('rewards.steps.earnShort', { defaultValue: 'In TRX, claim it from {{min}} TRX', min })
          : t('rewards.steps.earnRestNoMin', 'in TRX, claimed to this wallet'))}
      />
    </InsetSection>
  )
}
