import type { SettingsIconColor } from '@/shared/ui/walt'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Cell, Section, Subheadline, Switch, Text } from '@telegram-apps/telegram-ui'
import { isAxiosError } from 'axios'
import { AtSign, Eye, ToggleLeft, Wallet2 } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWallet } from '@/entities/wallet'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { canRequestWriteAccess, getTelegramUser, hapticNotify, hapticSelection, openTelegramLink, requestWriteAccess } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { InsetSection, NavCell, SettingsIcon as WaltIcon } from '@/shared/ui/walt'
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
  /**
   * The exposure below was read and accepted on THIS visit. Deliberately component
   * state: it is not stored, so a later visit shows "Who sees what" again before
   * the switch can publish the address.
   */
  const [acknowledged, setAcknowledged] = useState(false)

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
  // Off and the exposure has not been accepted yet: the switch is the only way to
  // publish, so it stays disabled until the tap on "I understand" (spec social-ui:
  // turning it on must not publish the address on a single tap).
  const needsAck = !findable && !acknowledged
  // Pending state: turning it on first waits for Telegram's write-access prompt.
  const asking = update.isPending && !!update.variables && !tgUser?.allowsWriteToPm
  const elsewhere = me.data?.findable && me.data.address && me.data.address !== wallet.address ? me.data.address : null
  const noUsernameError = update.isError && isAxiosError(update.error) && update.error.response?.status === 400

  const privacy: { key: string, Icon: typeof Eye, color: SettingsIconColor, text: string }[] = [
    { key: 'see', Icon: Eye, color: 'blue', text: t('social.findable.privacySee', 'Anyone who knows your @username can see this wallet address and its public TRON history.') },
    { key: 'wallet', Icon: Wallet2, color: 'green', text: t('social.findable.privacyWallet', 'Only this wallet is linked. Other wallets in Gasless stay private.') },
    { key: 'off', Icon: ToggleLeft, color: 'gray', text: t('social.findable.privacyOff', 'Turn it off any time. Lookups stop right away.') },
  ]

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-5 [&>*]:shrink-0" data-testid="find-by-username">
      <PageIntro
        className="pt-2"
        illustration="username"
        title={t('social.findable.title', 'Find me by username')}
        lead={t('social.findable.lead', 'Friends who know your @username can send you USDT without asking for your address.')}
      />

      {/* How a friend sees you when they search your @username (fills the band; live with the switch). */}
      {username && me.isSuccess && (
        <m.div
          layout
          transition={SPRING.layout}
          className="walt-card flex items-center gap-3 px-4 py-3"
          data-testid="findable-preview"
          aria-label={t('social.findable.previewLabel', 'How friends see you')}
        >
          <IdentityAvatar address={wallet.address} name={tgUser?.firstName} size={48} />
          <div className="min-w-0 flex-1">
            <Text weight="2" Component="p" className="truncate !text-ds-text">{`@${username}`}</Text>
            <Subheadline level="1" Component="p" className="truncate !text-ds-text-secondary">
              {findable
                ? t('social.findable.previewOn', { defaultValue: 'Pays to {{wallet}} · {{address}}', wallet: elsewhere ? t('social.findable.otherWallet', 'another wallet') : wallet.name, address: shortAddress(elsewhere ?? wallet.address, 4, 4) })
                : t('social.findable.previewOff', 'Friends see “not found”')}
            </Subheadline>
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            <m.div
              key={asking ? 'asking' : findable ? 'on' : declined ? 'denied' : 'off'}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={SPRING.pop}
              className={cn(
                'inline-flex h-7 shrink-0 items-center rounded-pill px-3',
                asking ? 'bg-ds-accent/15 text-ds-link' : findable ? 'bg-ds-success/15 text-ds-success' : declined ? 'bg-ds-danger/15 text-ds-danger' : 'bg-ds-fill text-ds-text-secondary',
              )}
            >
              <Subheadline level="2" weight="2" Component="span">
                {asking
                  ? t('social.findable.chipAsking', 'Waiting')
                  : findable
                    ? t('social.findable.on', 'On')
                    : declined
                      ? t('social.findable.chipDenied', 'No permission')
                      : t('social.findable.off', 'Off')}
              </Subheadline>
            </m.div>
          </AnimatePresence>
        </m.div>
      )}

      {!username && (
        <InlineStatus
          tone="info"
          title={t('social.findable.noUsernameTitle', 'You have no Telegram username')}
          action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => openTelegramLink('https://t.me/settings')}>{t('social.findable.openSettings', 'Open Telegram settings')}</Button>}
        >
          {t('social.findable.noUsername', 'Set one in Telegram Settings → Username, then come back.')}
        </InlineStatus>
      )}

      {/*
        Who sees what comes BEFORE the switch: turning it on publishes this wallet's
        address on the first tap, so the lines are on screen first and the switch only
        arms after an explicit "I understand" (spec social-ui, "Sending to a username is
        opt-in with the exposure explained").
      */}
      <Section
        header={<Section.Header className="[&_*]:!normal-case">{t('social.findable.privacyTitle', 'Who sees what')}</Section.Header>}
      >
        {privacy.map(({ key, Icon, color, text }) => (
          <Cell key={key} multiline before={<WaltIcon color={color}><Icon /></WaltIcon>}>
            {text}
          </Cell>
        ))}
      </Section>

      {needsAck && (
        <InlineStatus
          tone="info"
          title={t('social.findable.ackTitle', 'Read this before turning it on')}
          action={(
            <Button
              mode="bezeled"
              size="s"
              className="min-h-11"
              data-testid="findable-ack"
              onClick={() => {
                hapticSelection()
                setAcknowledged(true)
              }}
            >
              {t('social.findable.ack', 'I understand')}
            </Button>
          )}
        >
          {t('social.findable.ackHint', 'Turning it on publishes this wallet address for your @username. The switch unlocks after you confirm.')}
        </InlineStatus>
      )}

      {me.isError
        ? <ErrorState title={t('social.findable.loadFailed', 'Could not load this setting')} error={getErrorInfo(me.error)} actions={<Button mode="bezeled" size="m" onClick={() => me.refetch()}>{t('social.common.retry', 'Try again')}</Button>} />
        : (
            <Section

              footer={(
                <Section.Footer>
                  <span className="text-ds-text-secondary">
                    {t('social.findable.footer', 'Turning it on lets our bot message you, to confirm your username and tell you when a friend sends.')}
                  </span>
                </Section.Footer>
              )}
            >
              <Cell
                multiline
                Component="label"
                data-testid="findable-toggle"
                before={<WaltIcon color="teal"><AtSign /></WaltIcon>}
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
                        // One source: the same `findable` the switch shows. Off + not yet
                        // acknowledged keeps it inert, so a tap can never publish.
                        disabled={!username || update.isPending || needsAck}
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
      {snack}
    </div>
  )
}

/** Settings rows for social payments (additive: rendered by AppSettingsPage behind flags). */
export function SocialSettingsSection() {
  const { t } = useTranslation()
  const me = useQuery({ queryKey: ME_KEY, queryFn: socialApi.getDirectoryMe, retry: false, enabled: SHIPPED.sendToUsername })
  if (!SHIPPED.sendToUsername)
    return null
  const rows = [
    SHIPPED.sendToUsername && (
      <NavCell
        key="findable"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<WaltIcon color="teal"><AtSign /></WaltIcon>}
        value={me.data ? (me.data.findable ? t('social.findable.on', 'On') : t('social.findable.off', 'Off')) : undefined}
        onClick={() => navigateForward(ROUTES.FIND_BY_USERNAME)}
        data-testid="settings-findable"
      >
        {t('social.findable.title', 'Find me by username')}
      </NavCell>
    ),
  ].filter(Boolean)
  return (
    <InsetSection header={t('social.settings.section', 'Payments')}>
      {rows}
    </InsetSection>
  )
}
