import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { IconTile } from '@/shared/ui/icon-tile'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Caption, Cell, Navigation, Section, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { KeyRound, Link2, Lock, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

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
  const connectReady = isFlagOn('ownWallet') || !telegram
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)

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
    ...(connectReady
      ? [{
          key: 'connect',
          tone: 'accent' as const,
          icon: <Link2 strokeWidth={2.2} />,
          title: t('onboarding.choose.connect', 'Connect wallet'),
          subtitle: t('onboarding.choose.connectSub', 'Use a wallet app you already have'),
          go: connect,
        }]
      : []),
  ]

  return (
    <div className="flex flex-1 flex-col">
      {/* Hero centred in the space above the cards; the cards sit low, in thumb reach. */}
      <div className="flex min-h-6 flex-1 flex-col items-center justify-center px-2 pt-6 text-center">
        <Sticker name={STICKER_FOR.createOrImport} size={112} />
        <Title level="1" weight="1" Component="h1" className="mt-5 max-w-[18ch] text-balance text-ds-text">
          {t('onboarding.choose.title', 'Your own TRON wallet')}
        </Title>
        <Subheadline level="1" Component="p" className="mt-2 max-w-[32ch] text-balance text-ds-text-secondary">
          {t('onboarding.choose.lead3', 'Only you hold its keys.')}
        </Subheadline>
      </div>

      {/* Rows from an array: a `false` child would still get a separator under the last row. */}
      <Section className="mt-6">
        {rows.map(row => (
          <Cell
            key={row.key}
            Component="button"
            multiline
            className="min-h-16 w-full text-left"
            disabled={isBusy}
            before={<IconTile tone={row.tone}>{row.icon}</IconTile>}
            after={<Navigation />}
            subtitle={row.subtitle}
            onClick={choose(row.go)}
          >
            {row.title}
          </Cell>
        ))}
      </Section>
      {/* Bottom chrome like every other step: a quiet footnote 16 pt above the safe area. */}
      <Caption level="1" Component="p" className="-mb-2 mt-6 flex items-center justify-center gap-1.5 text-ds-text-secondary">
        <Lock aria-hidden className="size-3.5" strokeWidth={2.2} />
        {t('onboarding.choose.footnote', 'Your keys never leave this device')}
      </Caption>
    </div>
  )
}
