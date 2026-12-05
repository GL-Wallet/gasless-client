import { Title } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { useUser } from '@/entities/user'
// Direct modules, not the feature's barrel: with the two referral screens in separate
// chunks, a barrel re-export that crosses them made Rollup build a chunk cycle.
import { useAllReferrals } from '@/features/referral/model/useAllReferrals'
import { useReferralSummary } from '@/features/referral/model/useReferralSummary'
import { AllFriends } from '@/features/referral/ui/RewardsFriendsList'

/** /referral/friends: every invited friend, with search and sorting (pushed from Rewards). */
export function ReferralFriendsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const summary = useReferralSummary(user?.id)
  const all = useAllReferrals(user?.id, summary.count.data)
  return (
    <div className="flex w-full flex-col gap-4 pt-2">
      <Title level="1" weight="1" Component="h1" className="!text-[28px] !leading-[34px] text-ds-text">
        {t('rewards.friends.allTitle', 'All friends')}
      </Title>
      <AllFriends
        userId={user?.id}
        friends={all.friends}
        error={all.isError || summary.count.isError}
        onRetry={() => {
          if (summary.count.isError)
            void summary.count.refetch()
          void all.refetch()
        }}
      />
    </div>
  )
}
