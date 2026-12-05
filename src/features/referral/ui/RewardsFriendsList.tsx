import type { UserData } from '@/entities/user'
import NumberFlow from '@number-flow/react'
import { Avatar, Button, Cell, Placeholder, SegmentedControl, Skeleton, Subheadline, Tappable, Text } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection, shareURL } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { SearchField } from '@/shared/ui/form'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection } from '@/shared/ui/walt'
import { formatToken } from '@/widgets/wallet-home'
import { friendEarned } from '../model/useAllReferrals'
import { referralShareUrl } from './RewardsHero'

/** Rows on the Rewards tab; more friends than this get "See all". */
export const TOP_FRIENDS = 5
/** Rows added per step on the All friends screen (the list never renders 100+ rows at once). */
const STEP = 30

function friendName(friend: UserData, t: (k: string, d: string) => string) {
  return friend.userName ? `@${friend.userName}` : t('rewards.friends.noName', 'Telegram user')
}

function FriendAvatar({ friend }: { friend: UserData }) {
  return <Avatar size={40} acronym={(friend.userName || '?').slice(0, 1).toUpperCase()} />
}

/** Rewards tab row: avatar, name, "Earned you 6.2 TRX". */
function TopFriendRow({ friend }: { friend: UserData }) {
  const { t, i18n } = useTranslation()
  return (
    <Cell
      before={<FriendAvatar friend={friend} />}
      subtitle={(
        <span className="tabular text-ds-text-secondary">
          {t('rewards.friends.earnedYou', { defaultValue: 'Earned you {{amount}}', amount: formatToken(friendEarned(friend), AVAILABLE_TOKENS.TRX, i18n.language) })}
        </span>
      )}
    >
      <span className="block truncate">{friendName(friend, t)}</span>
    </Cell>
  )
}

/**
 * Skeleton cells as a plain array (no fragment): the Section then puts its dividers
 * between them as between real rows, so the swap to the list moves nothing below.
 */
function skeletonRows(rows: number) {
  return Array.from({ length: rows }, (_, i) => (
    <Cell key={i} aria-hidden before={<Skeleton visible className="size-10 overflow-hidden rounded-full" />} subtitle={<Skeleton visible className="mt-1 h-4 w-28 overflow-hidden rounded-icon" />} after={<Skeleton visible className="h-5 w-16 overflow-hidden rounded-icon" />}>
      <Skeleton visible className="h-5 w-24 overflow-hidden rounded-icon" />
    </Cell>
  ))
}

/**
 * "Your friends · 128  See all ›" on the Rewards tab: the top earners only (at
 * most 5), so the page never grows with the friend count. 1 to 5 friends: the
 * whole list, no "See all".
 */
export function RewardsTopFriends({ friends, total, error, onRetry }: {
  friends: UserData[] | undefined
  total: number | undefined
  error: boolean
  onRetry: () => void
}) {
  const { t, i18n } = useTranslation()
  const top = useMemo(
    () => friends ? [...friends].sort((a, b) => friendEarned(b) - friendEarned(a)).slice(0, TOP_FRIENDS) : undefined,
    [friends],
  )
  const count = total ?? friends?.length
  const header = count
    ? t('rewards.friends.titleCount', { defaultValue: 'Your friends · {{n}}', n: new Intl.NumberFormat(i18n.language).format(count) })
    : t('rewards.friends.title', 'Your friends')
  const seeAll = (count ?? 0) > TOP_FRIENDS && (
    <Tappable
      Component="button"
      type="button"
      data-testid="rewards-friends-all"
      className="-my-2 flex min-h-11 items-center rounded-icon outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      onClick={() => {
        hapticImpact('light')
        navigateForward(ROUTES.REFERRAL_FRIENDS)
      }}
    >
      <Subheadline level="1" Component="span" className="text-ds-link-strong">{t('rewards.friends.seeAll', 'See all')}</Subheadline>
    </Tappable>
  )

  if (error && !friends) {
    return (
      <InsetSection header={header}>
        <div className="p-3">
          <ErrorPlaceholder
            title={t('referral.state.listErrorTitle', 'Couldn\'t load your friends')}
            description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
            onRetry={onRetry}
          />
        </div>
      </InsetSection>
    )
  }

  return (
    <InsetSection header={header} action={seeAll || undefined} data-testid="rewards-friends">
      {top ? top.map(f => <TopFriendRow key={f.id} friend={f} />) : skeletonRows(Math.min(count ?? 3, TOP_FRIENDS))}
    </InsetSection>
  )
}

type Sort = 'top' | 'recent' | 'active' | 'inactive'

/** All friends row: avatar, name, "Joined Nov 12", "+3.4 TRX"; inactive friends with a username get Nudge. */
function FriendRow({ friend, nudge, userId }: { friend: UserData, nudge: boolean, userId: string | undefined }) {
  const { t, i18n } = useTranslation()
  const earned = friendEarned(friend)
  const joined = new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' }).format(new Date(friend.createdAt))
  const name = friendName(friend, t)
  const onNudge = () => {
    hapticImpact('light')
    // Telegram's share sheet with the invite link; the user picks the friend's chat.
    shareURL(
      referralShareUrl(userId),
      t('rewards.friends.nudgeText', { defaultValue: '@{{name}}, send your first USDT with Gasless: the network fee is lower than anywhere else.', name: friend.userName }),
    )
  }
  return (
    <Cell
      before={<FriendAvatar friend={friend} />}
      subtitle={<span className="tabular text-ds-text-secondary">{t('rewards.friends.joined', { defaultValue: 'Joined {{date}}', date: joined })}</span>}
      after={nudge && friend.userName
        ? (
            <Button mode="bezeled" size="s" className="!rounded-full" onClick={onNudge} data-testid="friend-nudge">
              {t('rewards.friends.nudge', 'Nudge')}
            </Button>
          )
        : (
            <Text className={cn('tabular', earned > 0 ? 'text-ds-success' : 'text-ds-text-secondary')}>
              {earned > 0 ? `+${formatToken(earned, AVAILABLE_TOKENS.TRX, i18n.language)}` : formatToken(0, AVAILABLE_TOKENS.TRX, i18n.language)}
            </Text>
          )}
    >
      <span className="block truncate">{name}</span>
    </Cell>
  )
}

function CountTile({ label, value, suffix, testId }: { label: string, value: number | undefined, suffix?: string, testId: string }) {
  const { i18n } = useTranslation()
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-card bg-tg-section px-3 py-3" data-testid={testId} data-value={value}>
      {value === undefined
        ? <Skeleton visible className="w-14 overflow-hidden rounded-icon"><Text weight="2">00</Text></Skeleton>
        : <Text weight="2" className="tabular truncate text-ds-text"><NumberFlow value={value} locales={i18n.language} format={{ maximumFractionDigits: 2 }} suffix={suffix ? ` ${suffix}` : undefined} /></Text>}
      <Subheadline level="1" className="text-balance leading-5 text-ds-text-secondary">{label}</Subheadline>
    </div>
  )
}

/**
 * All friends (owner 2026-12-04): counts on top (joined, sent at least once,
 * earned), a sticky search and sort chips, then the list 30 rows at a time with
 * skeleton rows while the next step mounts (the API has no search or sort, so
 * the whole list is read once and filtered here).
 */
export function AllFriends({ friends, error, onRetry, userId }: { friends: UserData[] | undefined, error: boolean, onRetry: () => void, userId: string | undefined }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('top')
  const [shown, setShown] = useState(STEP)
  const sentinel = useRef<HTMLDivElement>(null)

  const counts = useMemo(() => friends && {
    joined: friends.length,
    sent: friends.filter(f => friendEarned(f) > 0).length,
    earned: friends.reduce((sum, f) => sum + friendEarned(f), 0),
  }, [friends])

  const list = useMemo(() => {
    if (!friends)
      return undefined
    const q = query.trim().replace(/^@/, '').toLowerCase()
    let rows = q ? friends.filter(f => f.userName.toLowerCase().includes(q)) : friends
    if (sort === 'active')
      rows = rows.filter(f => friendEarned(f) > 0)
    if (sort === 'inactive')
      rows = rows.filter(f => friendEarned(f) <= 0)
    const byDate = (a: UserData, b: UserData) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    return [...rows].sort(sort === 'top' || sort === 'active' ? (a, b) => friendEarned(b) - friendEarned(a) || byDate(a, b) : byDate)
  }, [friends, query, sort])

  // A new search or sort starts from the top again.
  useEffect(() => setShown(STEP), [query, sort])

  const more = !!list && shown < list.length
  useEffect(() => {
    const el = sentinel.current
    if (!el || !more)
      return
    const io = new IntersectionObserver((entries) => {
      if (entries.some(e => e.isIntersecting))
        setShown(n => n + STEP)
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [more, shown])

  if (error && !friends) {
    return (
      <ErrorPlaceholder
        title={t('referral.state.listErrorTitle', 'Couldn\'t load your friends')}
        description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
        onRetry={onRetry}
      />
    )
  }

  const chips: { value: Sort, label: string }[] = [
    { value: 'top', label: t('rewards.friends.sort.top', 'Top') },
    { value: 'recent', label: t('rewards.friends.sort.recent', 'Recent') },
    { value: 'active', label: t('rewards.friends.sort.active', 'Active') },
    { value: 'inactive', label: t('rewards.friends.sort.inactive', 'Inactive') },
  ]

  return (
    <div className="flex flex-col gap-4 [&_section]:!m-0">
      <div className="flex gap-2" role="group" aria-label={t('rewards.friends.summary', 'Summary')}>
        <CountTile testId="friends-joined" label={t('rewards.friends.countJoined', 'Joined')} value={counts?.joined} />
        <CountTile testId="friends-sent" label={t('rewards.friends.countSent', 'Sent at least once')} value={counts?.sent} />
        <CountTile testId="friends-earned" label={t('rewards.friends.countEarned', 'Earned total')} value={counts?.earned} suffix="TRX" />
      </div>

      {/* Sticky under Telegram's header: the page bg behind it, so rows slide under cleanly. */}
      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 bg-ds-bg px-4 pb-2 pt-2">
        <SearchField
          data-testid="friends-search"
          value={query}
          onValueChange={setQuery}
          placeholder={t('rewards.friends.search', 'Search by @username')}
          aria-label={t('rewards.friends.search', 'Search by @username')}
        />
        {/* The shared segmented control (same as the Activity filter). */}
        <SegmentedControl aria-label={t('rewards.friends.sortLabel', 'Sort friends')} className="walt-segmented !flex-none">
          {chips.map(c => (
            <SegmentedControl.Item
              key={c.value}
              selected={sort === c.value}
              aria-pressed={sort === c.value}
              onClick={() => {
                if (c.value !== sort)
                  hapticSelection()
                setSort(c.value)
              }}
            >
              {c.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      {list && list.length === 0
        ? (
            <InsetSection>
              <Placeholder
                className="!py-8"
                header={query ? t('rewards.friends.noMatch', 'No friends found') : t('rewards.friends.noneInFilter', 'Nobody here yet')}
                description={<span className="text-ds-text-secondary">{query ? t('rewards.friends.noMatchText', 'Check the username and try again.') : t('rewards.friends.noneInFilterText', 'Try another filter.')}</span>}
              >
                <Sticker name={STICKER_FOR.unsure} size={64} />
              </Placeholder>
              <div className="flex justify-center pb-6">
                <Button
                  mode="bezeled"
                  size="m"
                  className="!rounded-full !px-6"
                  data-testid="friends-reset"
                  onClick={() => {
                    setQuery('')
                    setSort('top')
                  }}
                >
                  {t('rewards.friends.showAll', 'Show all friends')}
                </Button>
              </div>
            </InsetSection>
          )
        : (
            <InsetSection data-testid="friends-list">
              {list
                ? list.slice(0, shown).map((f, i) => (
                    <m.div
                      key={f.id}
                      initial={i < STEP ? { opacity: 0, y: 8 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i, 10) * 0.03, duration: 0.25 }}
                    >
                      <FriendRow friend={f} nudge={sort === 'inactive'} userId={userId} />
                    </m.div>
                  ))
                : skeletonRows(8)}
              {more && <div ref={sentinel} data-testid="friends-more">{skeletonRows(3)}</div>}
            </InsetSection>
          )}
    </div>
  )
}
