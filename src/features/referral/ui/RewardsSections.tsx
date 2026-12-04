import type { UserData } from '@/entities/user'
import type { SettingsIconColor } from '@/shared/ui/walt'
import type { ReactNode } from 'react'
import { isFlagOn } from '@/shared/config/flags'
import { LINKS } from '@/shared/config/links'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ModalHeader, SHEET_OVERLAY } from '@/shared/ui/modal-header'
import { ActionPill, InsetSection, NumberedCell, SettingsIcon } from '@/shared/ui/walt'
import { formatToken } from '@/widgets/wallet-home'
import { Avatar, ButtonCell, Caption, Cell, Modal, Navigation, Placeholder, Skeleton, Spinner, Subheadline, Tappable, Text, Title } from '@telegram-apps/telegram-ui'
import { Gift, Ticket, Zap } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { REFERRAL_PERCENT } from '../model/constants'

/**
 * "How it works" (Walt ref-26): numbered 28 pt circles joined by a thin line, a
 * 17 pt title and a hint sub-line; the last row has a gift and the reward. It
 * explains, it is not progress, so the rows are not tappable.
 */
export function RewardsSteps({ minClaim }: { minClaim: number | undefined }) {
  const { t, i18n } = useTranslation()
  const min = minClaim ? formatToken(minClaim, AVAILABLE_TOKENS.TRX, i18n.language) : undefined
  const sub = (text: string) => <span className="text-ds-text-secondary">{text}</span>
  return (
    <InsetSection header={t('rewards.steps.title', 'How it works')} className="walt-steps">
      <NumberedCell
        n={1}
        title={t('rewards.steps.share', 'Share your link')}
        subtitle={sub(t('rewards.steps.shareText', 'A friend opens Gasless from it and creates a wallet'))}
      />
      <NumberedCell
        n={2}
        title={t('rewards.steps.send', 'Your friend sends USDT')}
        subtitle={sub(t('rewards.steps.sendText', 'Each transfer pays a fee in TRX'))}
      />
      <NumberedCell
        icon={<Gift className="size-5" aria-hidden />}
        title={t('rewards.steps.earn', { defaultValue: 'You get {{percent}}% of that fee', percent: REFERRAL_PERCENT })}
        subtitle={(
          <span className="text-ds-text-secondary">
            <Subheadline weight="2" Component="span" className="text-ds-success">{`+${REFERRAL_PERCENT}%`}</Subheadline>
            {' '}
            {min
              ? t('rewards.steps.earnRest', { defaultValue: 'in TRX, claim it from {{min}}', min })
              : t('rewards.steps.earnRestNoMin', 'in TRX, claimed to this wallet')}
          </span>
        )}
      />
    </InsetSection>
  )
}

function FriendRow({ friend }: { friend: UserData }) {
  const { t, i18n } = useTranslation()
  const trx = (v: number | undefined) => formatToken(v ?? 0, AVAILABLE_TOKENS.TRX, i18n.language)
  // Same field choice as before the redesign.
  const current = friend.isPartner ? friend.currentPartnerReward : friend.currentReward
  const total = friend.isPartner ? friend.totalPartnerReward : friend.totalReward
  const name = friend.userName ? `@${friend.userName}` : t('rewards.friends.noName', 'Telegram user')
  return (
    <Cell
      before={<Avatar size={40} acronym={(friend.userName || '?').slice(0, 1).toUpperCase()} />}
      subtitle={<span className="tabular text-ds-text-secondary">{t('rewards.friends.earnedAll', { defaultValue: 'Earned {{amount}}', amount: trx(total) })}</span>}
      after={(
        <span className="flex flex-col items-end">
          <Text className="tabular text-ds-text">{`+${trx(current)}`}</Text>
          <Caption level="1" className="text-ds-text-secondary">{t('rewards.friends.toClaim', 'to claim')}</Caption>
        </span>
      )}
    >
      <span className="block truncate">{name}</span>
    </Cell>
  )
}

interface FriendsProps {
  friends: UserData[]
  isLoading: boolean
  hasMore: boolean
  error?: unknown
  onMore: () => void
  onRetry: () => void
}

/** Friends who joined from the link, with "Show more" paging. Empty and error stay inside the section. */
export function RewardsFriends({ friends, isLoading, hasMore, error, onMore, onRetry }: FriendsProps) {
  const { t } = useTranslation()
  const hasError = error !== undefined && error !== null
  const title = t('rewards.friends.title', 'Your friends')

  if (hasError && friends.length === 0 && !isLoading) {
    return (
      <InsetSection header={title}>
        <div className="p-3">
          <ErrorPlaceholder
            title={t('referral.state.listErrorTitle', 'Couldn\'t load your friends')}
            description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
            error={getErrorInfo(error)}
            onRetry={onRetry}
          />
        </div>
      </InsetSection>
    )
  }

  if (friends.length === 0 && isLoading) {
    return (
      <InsetSection header={title}>
        {[0, 1].map(i => (
          <Cell key={i} before={<Skeleton visible className="overflow-hidden size-10 rounded-full" />} subtitle={<Skeleton visible className="overflow-hidden rounded-md mt-1 h-4 w-28" />} after={<Skeleton visible className="overflow-hidden rounded-md h-5 w-16" />}>
            <Skeleton visible className="overflow-hidden rounded-md h-5 w-24" />
          </Cell>
        ))}
      </InsetSection>
    )
  }

  if (friends.length === 0) {
    return (
      <InsetSection header={title}>
        <Placeholder
          className="!py-6"
          header={t('rewards.friends.emptyTitle', 'No friends yet')}
          description={<span className="text-ds-text-secondary">{t('rewards.friends.emptyText', 'Friends who join from your link show up here.')}</span>}
        >
          <Sticker name={STICKER_FOR.inviteFriends} size={64} />
        </Placeholder>
      </InsetSection>
    )
  }

  return (
    <InsetSection header={title}>
      {[
        ...friends.map(f => <FriendRow key={f.id} friend={f} />),
        (hasMore || isLoading) && (
          <ButtonCell key="more" className="justify-center" disabled={isLoading} onClick={onMore}>
            {isLoading ? <Spinner size="s" /> : t('wallet.history.showMore', 'Show more')}
          </ButtonCell>
        ),
      ].filter(Boolean)}
    </InsetSection>
  )
}

/**
 * Slots for rewards that land later: prepaid fee credits (v2Fees) and promo
 * codes (promoCodes). Hidden while both flags are off; "Soon" rows while on.
 */
export function RewardsMore() {
  const { t } = useTranslation()
  const rows = [
    isFlagOn('v2Fees') && { key: 'credits', icon: <Zap />, tone: 'orange', title: t('rewards.more.credits', 'Fee credits'), text: t('rewards.more.creditsText', 'Prepay network fees in USDT') },
    isFlagOn('promoCodes') && { key: 'promo', icon: <Ticket />, tone: 'purple', title: t('rewards.more.promo', 'Promo code'), text: t('rewards.more.promoText', 'Redeem a code from a partner') },
  ].filter(Boolean) as { key: string, icon: ReactNode, tone: SettingsIconColor, title: string, text: string }[]
  if (!rows.length)
    return null
  return (
    <InsetSection header={t('rewards.more.title', 'More rewards')}>
      {rows.map(r => (
        <Cell
          key={r.key}
          multiline
          before={<SettingsIcon color={r.tone}>{r.icon}</SettingsIcon>}
          subtitle={<span className="text-ds-text-secondary">{r.text}</span>}
          after={<Caption level="1" className="text-ds-text-secondary">{t('hub.soon', 'Soon')}</Caption>}
        >
          {r.title}
        </Cell>
      ))}
    </InsetSection>
  )
}

/**
 * Frequently asked (Walt ref-27): chevron rows, each opens its answer in a Walt
 * sheet (ref-07: a sticker, a bold centred title, the answer and a full-width
 * button). The terms link sits under the card in accent.
 */
export function RewardsFaq({ minClaim }: { minClaim: number | undefined }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState<number | null>(null)
  // Last opened answer: keeps the sheet's text while it slides out.
  const [shown, setShown] = useState(0)
  const min = minClaim ? formatToken(minClaim, AVAILABLE_TOKENS.TRX, i18n.language) : undefined
  const items = [
    {
      q: t('rewards.faq.what', 'What do I get?'),
      a: t('rewards.faq.whatAnswer', { defaultValue: '{{percent}}% of the network fee on every transfer your friends send from Gasless, batch transfers included. Rewards are counted in TRX.', percent: REFERRAL_PERCENT }),
      sticker: STICKER_FOR.rewardEarned,
    },
    {
      q: t('rewards.faq.friend', 'What does my friend get?'),
      a: t('rewards.faq.friendAnswer', 'The same Gasless wallet as everyone. Your link only tells us who invited them. Their fees stay the same.'),
      sticker: STICKER_FOR.inviteFriends,
    },
    {
      q: t('rewards.faq.claim', 'How do I get my reward?'),
      a: min
        ? t('rewards.faq.claimAnswer', { defaultValue: 'When you have at least {{min}} to claim, tap Claim. We send the TRX to this wallet on the TRON network.', min })
        : t('rewards.faq.claimAnswerNoMin', 'Tap Claim on this screen. We send the TRX to this wallet on the TRON network.'),
      sticker: STICKER_FOR.rewardEarned,
    },
  ]
  const terms = LINKS.referralTerms
  const item = items[shown]
  return (
    <div className="flex flex-col">
      <InsetSection header={t('rewards.faq.title', 'Frequently asked')}>
        {items.map((it, i) => (
          <Cell
            key={i}
            Component="button"
            type="button"
            multiline
            className="w-full text-left"
            after={<Navigation />}
            onClick={() => {
              hapticImpact('light')
              setShown(i)
              setOpen(i)
            }}
          >
            {it.q}
          </Cell>
        ))}
      </InsetSection>
      {terms && (
        <Tappable
          Component="button"
          type="button"
          className="mt-1.5 self-start rounded-md px-4 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
          onClick={() => openExternalLink(terms)}
        >
          <Subheadline className="text-ds-link-strong">{t('rewards.terms', 'Referral program terms')}</Subheadline>
        </Tappable>
      )}
      <Modal
        className="!bg-ds-bg"
        open={open !== null}
        onOpenChange={o => !o && setOpen(null)}
        overlayComponent={SHEET_OVERLAY}
        header={<ModalHeader><span className="sr-only">{item.q}</span></ModalHeader>}
      >
        <div className="flex flex-col items-center px-6 pb-[calc(var(--ds-safe-bottom)+16px)] text-center">
          <Sticker name={item.sticker} size={96} />
          <Title level="1" weight="1" Component="p" aria-hidden className="mt-4 !text-[28px] !leading-[34px] text-balance text-ds-text">{item.q}</Title>
          <Text Component="p" className="mt-3 block text-pretty text-ds-text-secondary">{item.a}</Text>
          <Modal.Close>
            <ActionPill className="mt-6">{t('rewards.faq.gotIt', 'Got it')}</ActionPill>
          </Modal.Close>
        </div>
      </Modal>
    </div>
  )
}
