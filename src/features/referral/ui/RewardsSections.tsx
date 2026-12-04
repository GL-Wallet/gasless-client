import type { UserData } from '@/entities/user'
import type { IconTileTone } from '@/shared/ui/icon-tile'
import type { ReactNode } from 'react'
import { isFlagOn } from '@/shared/config/flags'
import { LINKS } from '@/shared/config/links'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { IconTile } from '@/shared/ui/icon-tile'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ModalHeader } from '@/shared/ui/modal-header'
import { formatToken } from '@/widgets/wallet-home'
import { Avatar, ButtonCell, Caption, Cell, Modal, Navigation, Placeholder, Section, Skeleton, Spinner, Text, Timeline } from '@telegram-apps/telegram-ui'
import { Ticket, Zap } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { REFERRAL_PERCENT } from '../model/constants'

function header(text: string) {
  return <Section.Header className="[&_*]:!normal-case">{text}</Section.Header>
}

/**
 * "How it works" (Walt ref-26): three steps joined by a line, as a TGUI
 * Timeline inside the section. All steps are lit: it explains, it is not
 * progress. Not tappable.
 */
export function RewardsSteps({ minClaim }: { minClaim: number | undefined }) {
  const { t, i18n } = useTranslation()
  const min = minClaim ? formatToken(minClaim, AVAILABLE_TOKENS.TRX, i18n.language) : undefined
  const steps = [
    {
      title: t('rewards.steps.share', 'Share your link'),
      text: t('rewards.steps.shareText', 'A friend opens Gasless from it and creates a wallet'),
    },
    {
      title: t('rewards.steps.send', 'Your friend sends USDT'),
      text: t('rewards.steps.sendText', 'Each transfer pays a fee in TRX'),
    },
    {
      title: t('rewards.steps.earn', { defaultValue: 'You get {{percent}}% of that fee', percent: REFERRAL_PERCENT }),
      text: min
        ? t('rewards.steps.earnText', { defaultValue: 'In TRX. Claim it to this wallet from {{min}}', min })
        : t('rewards.steps.earnTextNoMin', 'In TRX, claimed to this wallet'),
    },
  ]
  return (
    <Section header={header(t('rewards.steps.title', 'How it works'))}>
      <div className="[&>*]:!gap-5 [&>*]:!px-5 [&>*]:!py-4">
        <Timeline active={steps.length - 1}>
          {steps.map((s, i) => (
            <Timeline.Item key={i} header={s.title}>
              <span className="text-ds-text-secondary">{s.text}</span>
            </Timeline.Item>
          ))}
        </Timeline>
      </div>
    </Section>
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
      subtitle={<span className="tabular text-ds-text-secondary">{t('rewards.friends.allTime', { defaultValue: 'All time: {{amount}}', amount: trx(total) })}</span>}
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
  const title = header(t('rewards.friends.title', 'Friends'))

  if (hasError && friends.length === 0 && !isLoading) {
    return (
      <Section header={title}>
        <div className="p-3">
          <ErrorPlaceholder
            title={t('referral.state.listErrorTitle', 'Couldn\'t load your friends')}
            description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
            error={getErrorInfo(error)}
            onRetry={onRetry}
          />
        </div>
      </Section>
    )
  }

  if (friends.length === 0 && isLoading) {
    return (
      <Section header={title}>
        {[0, 1].map(i => (
          <Cell key={i} before={<Skeleton visible className="overflow-hidden size-10 rounded-full" />} subtitle={<Skeleton visible className="overflow-hidden rounded-md mt-1 h-4 w-28" />} after={<Skeleton visible className="overflow-hidden rounded-md h-5 w-16" />}>
            <Skeleton visible className="overflow-hidden rounded-md h-5 w-24" />
          </Cell>
        ))}
      </Section>
    )
  }

  if (friends.length === 0) {
    return (
      <Section header={title}>
        <Placeholder
          className="!py-6"
          header={t('rewards.friends.emptyTitle', 'No friends yet')}
          description={<span className="text-ds-text-secondary">{t('rewards.friends.emptyText', 'Friends who join from your link show up here.')}</span>}
        >
          <Sticker name={STICKER_FOR.inviteFriends} size={64} />
        </Placeholder>
      </Section>
    )
  }

  return (
    <Section header={title}>
      {[
        ...friends.map(f => <FriendRow key={f.id} friend={f} />),
        (hasMore || isLoading) && (
          <ButtonCell key="more" className="justify-center" disabled={isLoading} onClick={onMore}>
            {isLoading ? <Spinner size="s" /> : t('wallet.history.showMore', 'Show more')}
          </ButtonCell>
        ),
      ].filter(Boolean)}
    </Section>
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
  ].filter(Boolean) as { key: string, icon: ReactNode, tone: IconTileTone, title: string, text: string }[]
  if (!rows.length)
    return null
  return (
    <Section header={header(t('rewards.more.title', 'More rewards'))}>
      {rows.map(r => (
        <Cell
          key={r.key}
          multiline
          before={<IconTile tone={r.tone}>{r.icon}</IconTile>}
          subtitle={<span className="text-ds-text-secondary">{r.text}</span>}
          after={<Caption level="1" className="text-ds-text-secondary">{t('hub.soon', 'Soon')}</Caption>}
        >
          {r.title}
        </Cell>
      ))}
    </Section>
  )
}

/** Frequently asked (Walt ref-27): three rows, each opens its answer in a sheet. Terms line under it. */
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
    },
    {
      q: t('rewards.faq.friend', 'What does my friend get?'),
      a: t('rewards.faq.friendAnswer', 'The same Gasless wallet as everyone. Your link only tells us who invited them. Their fees stay the same.'),
    },
    {
      q: t('rewards.faq.claim', 'How do I get my reward?'),
      a: min
        ? t('rewards.faq.claimAnswer', { defaultValue: 'When you have at least {{min}} to claim, tap Claim. We send the TRX to this wallet on the TRON network.', min })
        : t('rewards.faq.claimAnswerNoMin', 'Tap Claim on this screen. We send the TRX to this wallet on the TRON network.'),
    },
  ]
  const terms = LINKS.referralTerms
  return (
    <div className="flex flex-col gap-2">
      <Section header={header(t('rewards.faq.title', 'Questions'))}>
        {items.map((item, i) => (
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
            {item.q}
          </Cell>
        ))}
      </Section>
      {terms && (
        <Caption level="1" Component="p" className="px-4 text-ds-text-secondary">
          <button type="button" className="min-h-11 text-ds-link-strong underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none" onClick={() => openExternalLink(terms)}>
            {t('rewards.terms', 'Referral program terms')}
          </button>
        </Caption>
      )}
      <Modal
        className="!bg-ds-bg"
        open={open !== null}
        onOpenChange={o => !o && setOpen(null)}
        header={<ModalHeader>{items[shown].q}</ModalHeader>}
      >
        <Text Component="p" className="block px-5 pb-[calc(var(--ds-safe-bottom)+24px)] pt-1 text-ds-text">
          {items[shown].a}
        </Text>
      </Modal>
    </div>
  )
}
