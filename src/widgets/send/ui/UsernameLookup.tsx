import { Button, Cell, Section, Spinner } from '@telegram-apps/telegram-ui'
import { AtSign, UserPlus } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { shortAddress, useUsernameLookup } from '@/features/wallet-actions/transfer'
import { hapticImpact } from '@/shared/lib/telegram'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'

/**
 * "@username" row under the recipient field (flag socialPayments, spec 003 §4).
 * Found: name and short address with a "Use" button; the address is filled in
 * only on that tap. Not found: say so plainly and offer an invite.
 */
export function UsernameLookup({ username, onUse }: { username: string, onUse: (address: string, username: string) => void }) {
  const { t } = useTranslation()
  const { result, invite } = useUsernameLookup(username)

  if (result.state === 'looking') {
    return (
      <Section>
        <Cell before={<Spinner size="s" />}>
          <span className="text-ds-text-secondary">{t('send.username.looking', { defaultValue: 'Looking up @{{username}}…', username })}</span>
        </Cell>
      </Section>
    )
  }

  if (result.state === 'found') {
    return (
      <Section>
        <Cell
          before={<IdentityAvatar address={result.address} name={`@${result.username}`} />}
          subtitle={<span className="tabular text-ds-text-secondary">{t('send.identity.to', { defaultValue: 'to {{address}}', address: shortAddress(result.address) })}</span>}
          after={(
            <Button
              size="s"
              mode="filled"
              className="min-h-11 min-w-16"
              onClick={() => {
                hapticImpact('light')
                onUse(result.address, result.username)
              }}
            >
              {t('send.username.use', 'Use')}
            </Button>
          )}
        >
          {`@${result.username}`}
        </Cell>
      </Section>
    )
  }

  const notFound = result.state === 'notFound'
  const sendInvite = () => invite.mutate(
    t('send.username.inviteText', 'I want to send you USDT. Open Gasless and turn on “Find me by username”.'),
    {
      onSuccess: () => toast.success(t('send.username.invited', { defaultValue: 'We will tell you when @{{username}} can receive', username })),
      onError: () => toast.error(t('send.username.inviteFailed', 'Could not create the invite. Try again.')),
    },
  )

  return (
    <Section>
      {[
        <Cell
          key="status"
          multiline
          before={(
            <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-fill text-ds-text-secondary">
              <AtSign className="size-5" />
            </span>
          )}
          subtitle={(
            <span className="text-ds-text-secondary">
              {notFound
                ? t('send.username.notFoundHint', 'They may not use Gasless yet, or have not turned on “Find me by username”.')
                : result.state === 'rateLimited'
                  ? t('send.username.rateLimited', 'Too many lookups. Try again in a few minutes.')
                  : t('send.username.errorHint', 'Check your connection and try again.')}
            </span>
          )}
          after={result.state === 'error' && (
            <Button size="s" mode="bezeled" className="min-h-11" onClick={result.retry}>
              {t('transfer.feeState.retry', 'Retry')}
            </Button>
          )}
        >
          {notFound
            ? t('send.username.notFound', { defaultValue: '@{{username}} can’t receive by username', username })
            : t('send.username.error', { defaultValue: 'Couldn’t look up @{{username}}', username })}
        </Cell>,
        notFound && (
          <Cell
            key="invite"
            Component="button"
            type="button"
            className="w-full text-left"
            disabled={invite.isPending}
            before={invite.isPending ? <Spinner size="s" /> : <UserPlus className="size-5 text-ds-link" aria-hidden />}
            onClick={sendInvite}
          >
            <span className="text-ds-link-strong">{t('send.username.invite', { defaultValue: 'Invite @{{username}}', username })}</span>
          </Cell>
        ),
      ].filter(Boolean)}
    </Section>
  )
}
