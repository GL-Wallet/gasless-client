import { requestWriteAccess, shareWithFallback } from '@/shared/lib/telegram'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Button, Cell, Section, Spinner } from '@telegram-apps/telegram-ui'
import { isAxiosError } from 'axios'
import { UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { PersonAvatar } from './kit/PersonAvatar'
import { useSnack } from './kit/Snack'

interface Props {
  username: string
  onResolved: (address: string, username: string) => void
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(setDebounced, ms, value)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

/**
 * Resolves "@username" to a Gasless user's address (VITE_FF_SEND_TO_USERNAME).
 * Only users who opted in ("findable") resolve. Otherwise: invite them.
 * The lookup is debounced and the address is used only after an explicit tap,
 * so a pause at "@alice" while typing "@alice_smith" never fills in @alice.
 * TGUI Section/Cell with an Avatar, like a Telegram contact row.
 */
export function UsernameResolver({ username: typed, onResolved }: Props) {
  const { t } = useTranslation()
  const username = useDebounced(typed, 600)
  const settled = username === typed
  const { snack, show } = useSnack()

  const lookup = useQuery({
    queryKey: ['social-lookup', username],
    queryFn: () => socialApi.lookupUsername(username),
    enabled: settled,
    retry: false,
    staleTime: 60_000,
  })

  const invite = useMutation({
    mutationFn: async () => {
      // The bot needs write access to tell us when the friend joins.
      await requestWriteAccess().catch(() => false)
      return socialApi.createInvite(username)
    },
    onSuccess: async ({ link, preparedMessageId }) => {
      if (!link) {
        show(t('social.username.inviteUnavailable', 'Invites are not available right now'), { tone: 'error' })
        return
      }
      await shareWithFallback({
        preparedMessageId,
        url: link,
        text: t('social.username.inviteText', 'I want to send you USDT on Gasless. Create a wallet, no TRX needed.'),
      })
      show(t('social.username.invited', { defaultValue: 'We will tell you when @{{username}} joins', username }))
    },
    onError: () => show(t('social.username.inviteFailed', 'Could not create the invite'), { tone: 'error' }),
  })

  let body
  if (!settled || lookup.isLoading) {
    body = (
      <Cell before={<Spinner size="s" />}>
        <span className="text-ds-text-secondary">{t('social.username.looking', { defaultValue: 'Looking up @{{username}}…', username })}</span>
      </Cell>
    )
  }
  else if (lookup.data) {
    const found = lookup.data
    body = (
      <Cell
        data-testid="username-found"
        before={<PersonAvatar address={found.address} name={found.username} size={40} />}
        subtitle={<span className="tabular font-mono text-ds-text-secondary">{shortAddress(found.address, 6, 6)}</span>}
        after={<Button type="button" mode="bezeled" size="s" className="min-h-11" onClick={() => onResolved(found.address, username)}>{t('social.username.use', 'Use')}</Button>}
      >
        {`@${found.username}`}
      </Cell>
    )
  }
  else {
    const notFound = isAxiosError(lookup.error) && lookup.error.response?.status === 404
    const rateLimited = isAxiosError(lookup.error) && lookup.error.response?.status === 429
    body = (
      <Cell
        multiline
        data-testid="username-not-found"
        description={notFound ? <span className="text-ds-text-secondary">{t('social.username.notFoundHint', 'They may not use Gasless, or they have not turned on “Find me by username”. Invite them; we will notify you when they can receive.')}</span> : undefined}
      >
        {rateLimited
          ? t('social.username.rateLimited', 'Too many lookups. Try again in a few minutes.')
          : notFound
            ? t('social.username.notFound', { defaultValue: '@{{username}} can’t receive by username yet.', username })
            : t('social.username.error', { defaultValue: 'Could not look up @{{username}}.', username })}
      </Cell>
    )
    if (notFound) {
      body = (
        <>
          {body}
          <Cell
            before={<UserPlus className="size-5 text-ds-link" aria-hidden />}
            onClick={() => invite.mutate()}
            after={invite.isPending ? <Spinner size="s" /> : undefined}
          >
            <span className="text-[color:var(--social-link)]">{t('social.username.invite', { defaultValue: 'Invite @{{username}}', username })}</span>
          </Cell>
        </>
      )
    }
  }

  return (
    <>
      <Section className="[&>div]:!rounded-2xl">{body}</Section>
      {snack}
    </>
  )
}
