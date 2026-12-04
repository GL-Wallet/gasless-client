import type { ExternalSignerKind } from '@/kernel/signer'
import type { ConnectMethodsProps } from './ConnectMethods'
import { LargeTitle, Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { WALLET_LABELS } from '../model/wallets'
import { ConnectMethods } from './ConnectMethods'

interface Props {
  /** Analytics: where the user came from (onboarding, switcher, reconnect). */
  entry: string
  /** From a wallet DApp browser deep link: connect this wallet right away. */
  autoKind?: ExternalSignerKind
  /** Reconnecting an existing wallet of this kind. */
  reconnectKind?: ExternalSignerKind
  /** Reconnecting: the address the wallet must come back on. */
  reconnectAddress?: string
  /** DEV gallery only: start in this state (WalletConnect shown without a project id). */
  previewState?: ConnectMethodsProps['previewState']
}

/**
 * The /connect-wallet page (spec 007, redesigned in 015): deep links from a
 * wallet's DApp browser, onboarding on the plain web, and reconnect.
 */
export function ConnectWallet({ entry, autoKind, reconnectKind, reconnectAddress, previewState }: Props) {
  const { t } = useTranslation()
  return (
    <div className="ds-aa flex flex-1 flex-col gap-6 pb-[calc(var(--ds-safe-bottom)+16px)] pt-4" data-testid="connect-wallet">
      <header>
        <LargeTitle weight="1" Component="h1" className="text-ds-text">
          {reconnectKind
            ? t('ownWallet.connect.reconnectTitle', { wallet: WALLET_LABELS[reconnectKind], defaultValue: 'Reconnect {{wallet}}' })
            : t('ownWallet.connect.title', { defaultValue: 'Connect your wallet' })}
        </LargeTitle>
        <Text Component="p" className="mt-2 text-ds-text-secondary">
          {reconnectKind && reconnectAddress
            ? t('ownWallet.connect.reconnectText', { address: `${reconnectAddress.slice(0, 4)}…${reconnectAddress.slice(-4)}`, defaultValue: 'Connect it again on the same account ({{address}}) to keep sending.' })
            : t('ownWallet.connect.description', {
                defaultValue: 'Send USDT from the wallet you already use. Your keys stay in your wallet: Gasless only asks it to sign.',
              })}
        </Text>
      </header>
      <ConnectMethods
        entry={entry}
        autoKind={autoKind}
        reconnectKind={reconnectKind}
        reconnectAddress={reconnectAddress}
        previewState={previewState}
      />
    </div>
  )
}
