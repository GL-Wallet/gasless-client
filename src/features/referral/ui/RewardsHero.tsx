import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, shareURL } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Button, IconButton, Text, Title } from '@telegram-apps/telegram-ui'
import { Check, Copy, Forward } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { REFERRAL_PERCENT } from '../model/constants'

const TOP_INSET = '(var(--ds-safe-top) + var(--ds-content-safe-top) + 12px)'

/** Invite link for this user: the bot's Mini App link with the user id as start param. */
export function referralShareUrl(userId: string | undefined) {
  return `${import.meta.env.VITE_APP_SHARE_LINK}?startapp=${userId}`
}

/**
 * Rewards hero (Walt ref-26): illustration, the concrete reward as the title,
 * one line on how it is paid, then "Share link" (the one filled button on the
 * screen) and a copy icon button.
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
      // Walt ref-26: the offer sits on its own tinted band, full bleed, fading into the page.
      // Negative margins cancel MainLayout's insets so the band reaches the screen edges and top.
      className="-mx-4 flex flex-col items-center gap-3 bg-gradient-to-b from-ds-accent-tint to-transparent px-6 pb-2 text-center"
      style={{ marginTop: `calc(-1 * ${TOP_INSET})`, paddingTop: `calc(${TOP_INSET} + 8px)` }}
    >
      <Sticker name={STICKER_FOR.rewardEarned} size={96} />
      <Title id="rewards-title" level="1" weight="1" Component="h1" className="mt-1 text-balance text-ds-text">
        {t('rewards.title', { defaultValue: 'Get {{percent}}% of your friends\' fees', percent: REFERRAL_PERCENT })}
      </Title>
      <Text Component="p" className="max-w-[34ch] text-pretty text-ds-text-secondary">
        {t('rewards.lead', { defaultValue: 'Invite friends to Gasless. Each time they send USDT, {{percent}}% of the network fee comes back to you in TRX.', percent: REFERRAL_PERCENT })}
      </Text>
      <div className="mt-2 flex w-full items-center gap-3">
        <Button
          mode="filled"
          size="l"
          stretched
          disabled={!ready}
          before={<Forward className="size-5" aria-hidden />}
          onClick={onShare}
        >
          {t('rewards.share', 'Share link')}
        </Button>
        <IconButton
          mode="bezeled"
          size="l"
          disabled={!ready}
          aria-label={isCopied ? t('rewards.linkCopied', 'Invite link copied') : t('rewards.copyLink', 'Copy invite link')}
          className="!size-[50px] shrink-0 !rounded-xl"
          onClick={onCopy}
        >
          {isCopied ? <Check className="size-6" aria-hidden /> : <Copy className="size-6" aria-hidden />}
        </IconButton>
      </div>
    </header>
  )
}
