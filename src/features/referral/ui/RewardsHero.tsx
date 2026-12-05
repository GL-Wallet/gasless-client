import { Check, Copy, Forward } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, shareURL } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ActionPill, ActionRound, HeroBlock } from '@/shared/ui/walt'
import { REFERRAL_PERCENT } from '../model/constants'
import './rewards-hero.css'

/**
 * The hero card's top colour, the same value as `--rh-top` in walt.css and the fallback in
 * rewards-hero.css. It used to be Telegram's header colour as well, while the hero was a
 * full-bleed band running up under the header; as an inset card (GLASS-AND-LIFE B) it no
 * longer reaches the header, so the header keeps the page colour.
 */
export const REWARDS_HERO_TOP = '#2f6bea'

/** Invite link for this user: the bot's Mini App link with the user id as start param. */
export function referralShareUrl(userId: string | undefined) {
  // Unset in mock/dev builds: the production bot link (.env.example), never "undefined?startapp=".
  const base = (import.meta.env.VITE_APP_SHARE_LINK as string | undefined) || 'https://t.me/GaslessWalletBot/wallet'
  return telegramStartLink(base, userId ?? '')
}

/**
 * `t.me/<bot>/<app>` (a named Mini App): `?startapp=`, which Telegram hands to the app. A bare
 * `t.me/<bot>` (no Main Mini App, e.g. the staging bot) drops `startapp`, so it gets `?start=`:
 * the bot's /start records the referral (same rule as the backend's telegramDeepLink).
 */
export function telegramStartLink(base: string, param: string): string {
  try {
    const url = new URL(base)
    const segments = url.pathname.split('/').filter(Boolean)
    url.searchParams.set(segments.length >= 2 ? 'startapp' : 'start', param)
    return url.toString()
  }
  catch {
    return `${base}?startapp=${param}`
  }
}

/**
 * Rewards hero (Walt ref-26, GLASS-AND-LIFE B): the offer on an accent CARD — inset 8 from the
 * screen edges, r28 (--r-xl) — with the sticker, the reward as a 28 pt white title, a 17 pt
 * subtitle, the white "Share link" pill and a round glass copy button. It used to be a
 * full-bleed band running up under Telegram's header; the spec makes it a card.
 */
export function RewardsHero({ userId }: { userId: string | undefined }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  const url = referralShareUrl(userId)
  const ready = !!userId

  const onShare = () => {
    // Same text as before the redesign (owner copy); see spec 014, open questions.
    shareURL(url, t('referral.shareText', 'Join Gasless Wallet - a decentralized wallet on Tron that reduces gas fees by up to 50%'))
  }

  const onCopy = async () => {
    await copy(url, 2000)
    hapticNotify('success')
    toast.success(t('rewards.linkCopied', 'Invite link copied'), { id: 'rewards-link-copied' })
  }

  return (
    <header
      aria-labelledby="rewards-title"
      // Walt ref-26 on the radius scale: an accent CARD inset 8 (MainLayout pads the page 16 and
      // 12 at the top, so -mx-2 / -mt-1 leave exactly 8 to the screen edge) with the hero radius
      // --r-xl (28).
      className="walt-hero walt-hero--referral rewards-hero-card -mx-2 -mt-1 rounded-hero"
    >
      <HeroBlock
        tone="accent"
        className="!bg-none !px-5"
        media={<Sticker name={STICKER_FOR.rewardEarned} size={120} />}
        titleAs="h1"
        titleId="rewards-title"
        title={<span className="block text-balance">{t('rewards.title', { defaultValue: 'Get {{percent}}% of your friends\' fees', percent: REFERRAL_PERCENT })}</span>}
        subtitle={(
          <span className="block text-pretty">
            {t('rewards.lead', { defaultValue: 'Invite friends to Gasless. Each time they send USDT, {{percent}}% of the network fee comes back to you in TRX.', percent: REFERRAL_PERCENT })}
          </span>
        )}
        actions={(
          <>
            <ActionPill
              tone="white"
              disabled={!ready}
              before={<Forward fill="currentColor" aria-hidden />}
              onClick={onShare}
            >
              {t('rewards.share', 'Share link')}
            </ActionPill>
            <ActionRound
              glass
              label={isCopied ? t('rewards.linkCopied', 'Invite link copied') : t('rewards.copyLink', 'Copy invite link')}
              onClick={ready ? onCopy : undefined}
            >
              {isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
            </ActionRound>
          </>
        )}
      />
    </header>
  )
}
