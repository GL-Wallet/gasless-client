import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { IconTile } from '@/shared/ui/icon-tile'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Cell, Navigation, Section, Text, Title } from '@telegram-apps/telegram-ui'
import { KeyRound, Link2, Plus } from 'lucide-react'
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
      <div className="min-h-6 flex-1" />
      <div className="flex flex-none flex-col items-center px-2 text-center">
        <Sticker name={STICKER_FOR.createOrImport} size={120} />
        <Title level="1" weight="1" Component="h1" className="mt-5 max-w-[18ch] text-balance text-ds-text">
          {t('onboarding.choose.title', 'Your own TRON wallet')}
        </Title>
        <Text Component="p" weight="3" className="mt-2.5 max-w-[30ch] text-balance text-ds-text">
          {t('onboarding.choose.lead2', 'Only you hold its keys. Choose how to start.')}
        </Text>
      </div>

      {/* Rows from an array: a `false` child would still get a separator under the last row. */}
      <Section className="mt-8">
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
      <div className="min-h-6 flex-[1.4]" />
    </div>
  )
}
