import { Caption, Cell, Navigation, Section, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { History, KeyRound, Link2, Lock, Plus } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RestoreArchivedSheet, useArchivedWallets, useWalletSetupActions } from '@/features/wallet-setup'
import { PREVIEW } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { DURATION, EASE_IOS, navigateForward, ONBOARDING, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { SettingsIcon } from '@/shared/ui/walt'

/**
 * Set up a wallet (spec 012 round 2). Reached when there is no wallet after
 * the welcome (the app was closed mid-setup, or the wallet was removed), so
 * it must not repeat the welcome's buttons: real choice cards instead, a
 * TGUI Section with one 64 pt Cell per way in (icon, title, subtitle).
 * "Connect wallet" shows only once it ships. A list page: grouped cards on
 * Telegram's secondary background in both themes. Outside Telegram only
 * connected wallets exist (spec 007): connect is the only card.
 */
export function WalletSetupPage() {
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  const { t } = useTranslation()
  const telegram = isTelegramRuntime()
  const connectReady = PREVIEW.ownWallet || !telegram
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)
  // Wallets kept by a sign-out (their encrypted phrases): restore with the old passcode.
  const archived = useArchivedWallets()
  const [restoreOpen, setRestoreOpen] = useState(false)

  const choose = (go: () => void) => () => {
    if (isBusy)
      return
    hapticImpact('light')
    go()
  }

  const rows = [
    ...(telegram
      ? [{
          key: 'create',
          tone: 'accent' as const,
          icon: <Plus strokeWidth={2.4} />,
          title: t('onboarding.choose.create', 'Create new wallet'),
          subtitle: t('onboarding.choose.createSub', 'New address, new 12-word phrase'),
          go: () => withPageTransition(() => void handleCreate()),
        }, {
          key: 'import',
          tone: 'green' as const,
          icon: <KeyRound strokeWidth={2.2} />,
          title: t('onboarding.welcome.haveWallet', 'I already have a wallet'),
          subtitle: t('onboarding.choose.importSub', 'Restore it with your 12 words'),
          go: () => withPageTransition(() => void handleImport()),
        }]
      : []),
    ...(telegram && archived.length
      ? [{
          key: 'restore',
          tone: 'orange' as const,
          icon: <History strokeWidth={2.2} />,
          title: t('onboarding.restore.title', 'Restore a previous wallet'),
          subtitle: t('onboarding.restore.sub', 'Unlock it with the passcode it used'),
          go: () => setRestoreOpen(true),
        }]
      : []),
    ...(connectReady
      ? [{
          key: 'connect',
          tone: 'indigo' as const,
          icon: <Link2 strokeWidth={2.2} />,
          title: t('onboarding.choose.connect', 'Connect wallet'),
          subtitle: t('onboarding.choose.connectSub', 'Use a wallet app you already have'),
          go: connect,
        }]
      : []),
  ]

  return (
    <div className="flex flex-1 flex-col">
      {/* Hero and choices are one group, a little above the middle: no dead
          band between the lead and the cards; the spare room goes above. */}
      <div className="min-h-6 flex-[1.4]" />
      <m.div
        className="flex flex-none flex-col items-center px-2 text-center"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: ONBOARDING.hero, ease: EASE_IOS }}
      >
        <Sticker name={STICKER_FOR.createOrImport} size={112} />
        <Title level="1" weight="1" Component="h1" className="mt-5 max-w-[18ch] text-balance text-ds-text">
          {t('onboarding.choose.title', 'Your own TRON wallet')}
        </Title>
        <Subheadline level="1" Component="p" className="mt-2 max-w-[32ch] text-balance text-ds-text-secondary">
          {t('onboarding.choose.lead3', 'Only you hold its keys.')}
        </Subheadline>
      </m.div>
      {/* Rows from an array: a `false` child would still get a separator under the last row.
          Walt list metrics: 40 pt tiles, 60 pt rows, 17/15 pt title and subtitle. */}
      <Section className="walt-divider-72 mt-8">
        {rows.map((row, i) => (
          <m.div
            key={row.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DURATION.base, delay: 0.08 + i * 0.05, ease: EASE_IOS }}
          >
            <Cell
              Component="button"
              multiline
              className="min-h-[60px] w-full text-left transition-transform duration-150 active:scale-[0.98]"
              disabled={isBusy}
              before={<SettingsIcon size="l" color={row.tone}>{row.icon}</SettingsIcon>}
              after={<Navigation />}
              subtitle={row.subtitle}
              onClick={choose(row.go)}
            >
              {row.title}
            </Cell>
          </m.div>
        ))}
      </Section>
      {/* Walt's legal line: 13 pt hint with a 13 pt lock, 16 pt under the cards. */}
      <Caption level="1" Component="p" className="mt-4 flex items-center justify-center gap-1.5 text-ds-text-secondary">
        <Lock aria-hidden className="size-[13px]" strokeWidth={2.2} />
        {t('onboarding.choose.footnote2', 'Your keys are encrypted on this device')}
      </Caption>
      <div className="min-h-4 flex-1" />
      <RestoreArchivedSheet open={restoreOpen} onOpenChange={setRestoreOpen} addresses={archived} />
    </div>
  )
}
