import { useWallet } from '@/entities/wallet'
import { SettingsIcon } from '@/features/app-settings/ui/SettingsIcon'
import { FLAGS } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward } from '@/shared/lib/motion'
import { canRequestWriteAccess, getTelegramUser, hapticNotify, hapticSelection, openTelegramLink, requestWriteAccess } from '@/shared/lib/telegram'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Cell, Navigation, Section, Switch } from '@telegram-apps/telegram-ui'
import { isAxiosError } from 'axios'
import { AtSign, Eye, Ticket, ToggleLeft, Wallet2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { PageIntro } from './kit/PageIntro'
import { useSnack } from './kit/Snack'
import './social.css'

const ME_KEY = ['social-directory-me']

class WriteAccessDeclined extends Error {
  constructor() {
    super('Write access declined')
    this.name = 'WriteAccessDeclined'
  }
}

/**
 * Settings → Find me by username (spec 003 §4, redesign spec 016). Off by
 * default. Turning it on first asks Telegram to let the bot message the user
 * (the backend verifies each lookup with getChat, and the bot tells inviters
 * when you join), then publishes this wallet's address for the @username.
 * The page says plainly who can see what.
 */
export function FindByUsername() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const qc = useQueryClient()
  const tgUser = getTelegramUser()
  const { snack, show } = useSnack()
  const username = tgUser?.username
  const [declined, setDeclined] = useState(false)

  const me = useQuery({ queryKey: ME_KEY, queryFn: socialApi.getDirectoryMe, retry: 1 })

  const update = useMutation({
    mutationFn: async (findable: boolean) => {
      if (findable && !tgUser?.allowsWriteToPm && canRequestWriteAccess()) {
        const status = await requestWriteAccess().catch(() => 'failed')
        if (status !== 'allowed')
          throw new WriteAccessDeclined()
      }
      return socialApi.setDirectory(findable ? { findable, address: wallet.address } : { findable })
    },
    onMutate: () => setDeclined(false),
    onSuccess: (data) => {
      qc.setQueryData(ME_KEY, data)
      hapticNotify('success')
      show(data.findable
        ? t('social.findable.onSnack', { defaultValue: 'Friends can now find you as @{{username}}', username: tgUser?.username ?? data.username ?? '' })
        : t('social.findable.offSnack', 'Lookups by your @username are off'), { tone: data.findable ? 'success' : 'info' })
    },
    onError: (error) => {
      hapticNotify('error')
      if (error instanceof WriteAccessDeclined)
        setDeclined(true)
    },
  })

  const findable = update.isPending ? !!update.variables : (me.data?.findable ?? false)
  // Pending state: turning it on first waits for Telegram's write-access prompt.
  const asking = update.isPending && !!update.variables && !tgUser?.allowsWriteToPm
  const elsewhere = me.data?.findable && me.data.address && me.data.address !== wallet.address ? me.data.address : null
  const noUsernameError = update.isError && isAxiosError(update.error) && update.error.response?.status === 400

  const privacy = [
    { key: 'see', Icon: Eye, text: t('social.findable.privacySee', 'Anyone who knows your @username can see this wallet address and its public TRON history.') },
    { key: 'wallet', Icon: Wallet2, text: t('social.findable.privacyWallet', 'Only this wallet is linked. Other wallets in Gasless stay private.') },
    { key: 'off', Icon: ToggleLeft, text: t('social.findable.privacyOff', 'Turn it off any time. Lookups stop right away.') },
  ]

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-5 [&>*]:shrink-0" data-testid="find-by-username">
      <PageIntro
        className="pt-2"
        illustration="username"
        title={t('social.findable.title', 'Find me by username')}
        lead={t('social.findable.lead', 'Friends who know your @username can send you USDT without asking for your address.')}
      />

      {!username && (
        <InlineStatus
          tone="info"
          title={t('social.findable.noUsernameTitle', 'You have no Telegram username')}
          action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => openTelegramLink('https://t.me/settings')}>{t('social.findable.openSettings', 'Open Telegram settings')}</Button>}
        >
          {t('social.findable.noUsername', 'Set one in Telegram Settings → Username, then come back.')}
        </InlineStatus>
      )}

      {me.isError
        ? <ErrorState title={t('social.findable.loadFailed', 'Could not load this setting')} error={getErrorInfo(me.error)} actions={<Button mode="bezeled" size="m" onClick={() => me.refetch()}>{t('social.common.retry', 'Try again')}</Button>} />
        : (
            <Section

              footer={(
                <Section.Footer>
                  <span className="text-ds-text-secondary">
                    {t('social.findable.footer', 'Turning it on asks Telegram to let our bot message you. The bot uses it to confirm your username and to tell you when a friend sends.')}
                  </span>
                </Section.Footer>
              )}
            >
              <Cell
                multiline
                Component="label"
                data-testid="findable-toggle"
                before={<SettingsIcon><AtSign /></SettingsIcon>}
                subtitle={asking
                  ? <span className="text-ds-text-secondary">{t('social.findable.asking', 'Waiting for Telegram permission…')}</span>
                  : declined && !findable
                    ? <span className="text-ds-danger">{t('social.findable.denied', 'Permission not given')}</span>
                    : username ? <span className="text-ds-text-secondary">{`@${username}`}</span> : undefined}
                after={me.isLoading
                  ? <Skeleton className="h-7 w-12 rounded-full" />
                  : (
                      <Switch
                        checked={findable}
                        disabled={!username || update.isPending}
                        aria-label={t('social.findable.switch', 'Find me by username')}
                        onChange={(e) => {
                          hapticSelection()
                          update.mutate(e.target.checked)
                        }}
                      />
                    )}
              >
                {t('social.findable.switch', 'Find me by username')}
              </Cell>
            </Section>
          )}

      {declined && (
        <InlineStatus
          tone="warning"
          title={t('social.findable.declinedTitle', 'Still off')}
          action={<Button mode="bezeled" size="s" className="min-h-11" loading={update.isPending} onClick={() => update.mutate(true)}>{t('social.common.retry', 'Try again')}</Button>}
        >
          {t('social.findable.declined', 'Without permission to message you, the bot cannot confirm your username. Try again and tap Allow.')}
        </InlineStatus>
      )}
      {update.isError && !declined && (
        <InlineStatus tone="danger" title={t('social.findable.failed', 'Could not change the setting')}>
          {noUsernameError
            ? t('social.findable.noUsername', 'Set one in Telegram Settings → Username, then come back.')
            : t('social.findable.failedHint', 'Check your connection and try again.')}
        </InlineStatus>
      )}
      {elsewhere && (
        <InlineStatus
          tone="info"
          title={t('social.findable.elsewhereTitle', 'Linked to another wallet')}
          action={<Button mode="bezeled" size="s" className="min-h-11" loading={update.isPending} onClick={() => update.mutate(true)}>{t('social.findable.useThis', 'Link this wallet instead')}</Button>}
        >
          {t('social.findable.elsewhere', { defaultValue: 'Payments to your username go to {{address}}.', address: shortAddress(elsewhere, 6, 6) })}
        </InlineStatus>
      )}

      <Section

        header={<Section.Header className="[&_*]:!normal-case">{t('social.findable.privacyTitle', 'Who sees what')}</Section.Header>}
      >
        {privacy.map(({ key, Icon, text }) => (
          <Cell key={key} multiline before={<Icon className="size-5 shrink-0 text-ds-text-secondary" aria-hidden />}>
            {text}
          </Cell>
        ))}
      </Section>
      {snack}
    </div>
  )
}

/** Settings rows for social payments (additive: rendered by AppSettingsPage behind flags). */
export function SocialSettingsSection() {
  const { t } = useTranslation()
  const me = useQuery({ queryKey: ME_KEY, queryFn: socialApi.getDirectoryMe, retry: false, enabled: FLAGS.sendToUsername })
  if (!FLAGS.sendToUsername && !FLAGS.checks)
    return null
  const rows = [
    FLAGS.sendToUsername && (
      <Cell
        multiline
        key="findable"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon><AtSign /></SettingsIcon>}
        after={(
          <span className="flex items-center gap-1 text-ds-text-secondary">
            {me.data ? (me.data.findable ? t('social.findable.on', 'On') : t('social.findable.off', 'Off')) : null}
            <Navigation />
          </span>
        )}
        onClick={() => navigateForward(ROUTES.FIND_BY_USERNAME)}
        data-testid="settings-findable"
      >
        {t('social.findable.title', 'Find me by username')}
      </Cell>
    ),
    FLAGS.checks && (
      <Cell
        multiline
        key="checks"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon><Ticket /></SettingsIcon>}
        after={<Navigation />}
        onClick={() => navigateForward(ROUTES.CHECKS)}
      >
        {t('social.checks.mine', 'Your checks')}
      </Cell>
    ),
  ].filter(Boolean)
  return (
    <Section className="social-ink" header={<Section.Header className="[&_*]:!normal-case">{t('social.settings.section', 'Payments')}</Section.Header>}>
      {rows}
    </Section>
  )
}
