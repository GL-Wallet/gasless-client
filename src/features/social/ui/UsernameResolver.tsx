import { requestWriteAccess, shareWithFallback } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { useMutation, useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { AtSign, Loader2, UserPlus } from 'lucide-react'
import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'

interface Props {
  username: string
  onResolved: (address: string, username: string) => void
}

/**
 * Resolves "@username" to a Gasless user's address (VITE_FF_SEND_TO_USERNAME).
 * Only users who opted in ("findable") resolve. Otherwise: invite them.
 */
export function UsernameResolver({ username, onResolved }: Props) {
  const { t } = useTranslation()

  const lookup = useQuery({
    queryKey: ['social-lookup', username],
    queryFn: () => socialApi.lookupUsername(username),
    retry: false,
    staleTime: 60_000,
  })

  useEffect(() => {
    if (lookup.data?.address)
      onResolved(lookup.data.address, username)
  }, [lookup.data, onResolved, username])

  const invite = useMutation({
    mutationFn: async () => {
      // The bot needs write access to tell us when the friend joins.
      await requestWriteAccess().catch(() => false)
      return socialApi.createInvite(username)
    },
    onSuccess: async ({ link, preparedMessageId }) => {
      if (!link) {
        toast.error(t('social.username.inviteUnavailable', 'Invites are not available right now'))
        return
      }
      await shareWithFallback({
        preparedMessageId,
        url: link,
        text: t('social.username.inviteText', 'I want to send you USDT on Gasless. Create a wallet, no TRX needed.'),
      })
      toast.success(t('social.username.invited', 'We will tell you when @{{username}} joins', { username }))
    },
    onError: () => toast.error(t('social.username.inviteFailed', 'Could not create the invite')),
  })

  if (lookup.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {t('social.username.looking', 'Looking up @{{username}}…', { username })}
      </div>
    )
  }

  if (lookup.data) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <AtSign className="size-4 text-green-500" />
        <span>
          @
          {lookup.data.username}
        </span>
        <span className="text-muted-foreground">{shortAddress(lookup.data.address)}</span>
      </div>
    )
  }

  const notFound = isAxiosError(lookup.error) && lookup.error.response?.status === 404
  const rateLimited = isAxiosError(lookup.error) && lookup.error.response?.status === 429

  return (
    <div className="space-y-2 rounded-md border border-dashed p-3" data-testid="username-not-found">
      <p className="text-sm">
        {rateLimited
          ? t('social.username.rateLimited', 'Too many lookups. Try again in a few minutes.')
          : notFound
            ? t('social.username.notFound', '@{{username}} can’t receive by username yet.', { username })
            : t('social.username.error', 'Could not look up @{{username}}.', { username })}
      </p>
      {notFound && (
        <>
          <p className="text-xs text-muted-foreground">
            {t('social.username.notFoundHint', 'They may not use Gasless, or they have not turned on “Find me by username”. Invite them; we will notify you when they can receive.')}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-2"
            disabled={invite.isPending}
            onClick={() => invite.mutate()}
          >
            <UserPlus className="size-4" />
            {t('social.username.invite', 'Invite @{{username}}', { username })}
          </Button>
        </>
      )}
    </div>
  )
}
