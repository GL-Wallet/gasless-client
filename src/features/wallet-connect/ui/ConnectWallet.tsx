import type { ExternalSignerKind, WcWallet } from '@/kernel/signer'
import {
  dappBrowserLink,
  detectInjected,
  isWalletConnectConfigured,
  WALLET_HOMEPAGES,
  WC_WALLETS,
  wcPairingLink,
} from '@/kernel/signer'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { openExternalLink } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Copy, ExternalLink, QrCode, ShieldCheck, Wallet } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useConnectWallet } from '../model/useConnectWallet'
import { connectPageUrl, INJECTED_KINDS, isMobileDevice, WALLET_LABELS } from '../model/wallets'

const ERROR_TEXT: Record<string, string> = {
  WALLET_REJECTED: 'You declined the connection in your wallet.',
  WALLET_NOT_CONNECTED: 'The wallet did not connect. Unlock it and try again.',
  WALLET_UNSUPPORTED: 'This connection method is not available.',
  WALLET_TIMEOUT: 'The wallet did not answer in time.',
}

interface Props {
  /** Analytics: where the user came from (onboarding, switcher, reconnect). */
  entry: string
  /** From a wallet DApp browser deep link: connect this wallet right away. */
  autoKind?: ExternalSignerKind
  /** Reconnecting an existing wallet of this kind. */
  reconnectKind?: ExternalSignerKind
  /** Reconnecting: the address the wallet must come back on. */
  reconnectAddress?: string
}

/**
 * "Connect your wallet": injected wallets (TronLink extension / DApp browsers),
 * WalletConnect (QR on desktop, wallet links on phones), and links that open
 * this page inside a wallet's DApp browser.
 */
export function ConnectWallet({ entry, autoKind, reconnectKind, reconnectAddress }: Props) {
  const { t } = useTranslation()
  const { state, connect, reset } = useConnectWallet(reconnectKind ? 'reconnect' : entry)
  const [injected, setInjected] = useState(() => detectInjected())
  // A ref: read when pairing finishes, after the user picked the wallet app.
  const wcWallet = useRef<WcWallet['id']>()
  const connectOptions = useMemo(() => ({
    getWcWalletId: () => wcWallet.current,
    expectedAddress: reconnectAddress,
  }), [reconnectAddress])

  // Leaving the page cancels a pending attempt (no late jump to Home).
  useEffect(() => reset, [reset])
  const mobile = useMemo(isMobileDevice, [])
  const telegram = isTelegramRuntime()
  const wcEnabled = isWalletConnectConfigured()
  const autoStarted = useRef(false)

  // Extensions inject after load; check again a few times.
  useEffect(() => {
    const timers = [300, 1000, 2500].map(ms => setTimeout(() => setInjected(detectInjected()), ms))
    return () => timers.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    if (autoStarted.current || !autoKind || autoKind === 'walletconnect' || !injected[autoKind])
      return
    autoStarted.current = true
    void connect(autoKind, connectOptions)
  }, [autoKind, connect, connectOptions, injected])

  const busy = state.status === 'connecting'
  const detected = INJECTED_KINDS.filter(kind => injected[kind])
  const notDetected = INJECTED_KINDS.filter(kind => !injected[kind])
  const wcUri = state.status === 'connecting' && state.kind === 'walletconnect' ? state.uri : undefined

  return (
    <div className="flex-1 flex flex-col gap-5 pt-2 pb-4" data-testid="connect-wallet">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold primary-gradient">
          {reconnectKind
            ? t('ownWallet.connect.reconnectTitle', { wallet: WALLET_LABELS[reconnectKind], defaultValue: `Reconnect ${WALLET_LABELS[reconnectKind]}` })
            : t('ownWallet.connect.title', { defaultValue: 'Connect your wallet' })}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('ownWallet.connect.description', {
            defaultValue: 'Send USDT from the wallet you already use. Your keys stay in your wallet: Gasless only asks it to sign.',
          })}
        </p>
      </div>

      {state.status === 'error' && (
        <div className="rounded-lg border border-destructive/50 p-3 text-sm space-y-2" role="alert">
          <p>{t(`ownWallet.connect.error.${state.code}`, { defaultValue: ERROR_TEXT[state.code] ?? 'Could not connect the wallet.' })}</p>
          <p className="text-xs text-muted-foreground">
            {state.code}
            {' · '}
            {state.message.slice(0, 160)}
          </p>
          <Button size="sm" variant="outline" onClick={reset}>{t('ownWallet.connect.tryAgain', { defaultValue: 'Try again' })}</Button>
        </div>
      )}

      {detected.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm text-muted-foreground">{t('ownWallet.connect.detected', { defaultValue: 'Found in this browser' })}</h2>
          {detected.map(kind => (
            <Button
              key={kind}
              className="w-full justify-start gap-2"
              disabled={busy}
              onClick={() => void connect(kind, connectOptions)}
              data-testid={`connect-${kind}`}
            >
              <Wallet className="size-4" />
              {busy && state.kind === kind
                ? t('ownWallet.connect.approve', { defaultValue: 'Approve in your wallet…' })
                : t('ownWallet.connect.connectWith', { wallet: WALLET_LABELS[kind], defaultValue: `Connect ${WALLET_LABELS[kind]}` })}
            </Button>
          ))}
        </section>
      )}

      {wcEnabled && (
        <section className="space-y-2">
          <h2 className="text-sm text-muted-foreground">
            {t('ownWallet.connect.wcTitle', { defaultValue: 'WalletConnect: Trust Wallet, SafePal and others' })}
          </h2>
          {!wcUri && (
            <Button
              variant={detected.length ? 'outline' : 'default'}
              className="w-full justify-start gap-2"
              disabled={busy}
              onClick={() => void connect('walletconnect', connectOptions)}
              data-testid="connect-walletconnect"
            >
              <QrCode className="size-4" />
              {busy && state.kind === 'walletconnect'
                ? t('ownWallet.connect.preparing', { defaultValue: 'Preparing…' })
                : t('ownWallet.connect.wcButton', { defaultValue: 'Connect with WalletConnect' })}
            </Button>
          )}
          {wcUri && (
            <WalletConnectPairing
              uri={wcUri}
              mobile={mobile}
              telegram={telegram}
              onPick={(wallet) => {
                wcWallet.current = wallet.id
                openExternalLink(wcPairingLink(wallet, wcUri))
              }}
            />
          )}
        </section>
      )}

      {busy && (
        <Button variant="ghost" className="w-full" onClick={reset} data-testid="connect-cancel">
          {t('ownWallet.prompt.cancel', { defaultValue: 'Cancel' })}
        </Button>
      )}

      {notDetected.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm text-muted-foreground">
            {mobile || telegram
              ? t('ownWallet.connect.openInApp', { defaultValue: 'Open Gasless inside your wallet app' })
              : t('ownWallet.connect.install', { defaultValue: 'Other wallets' })}
          </h2>
          {notDetected.map(kind => (
            <OpenInWalletRow key={kind} kind={kind} mobile={mobile || telegram} />
          ))}
          {telegram && (
            <p className="text-xs text-muted-foreground">
              {t('ownWallet.connect.telegramHint', {
                defaultValue: 'The wallet opens Gasless in its own browser. That copy works on its own; come back to Telegram when you are done.',
              })}
            </p>
          )}
        </section>
      )}

      <p className="mt-auto flex items-start gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 mt-0.5 shrink-0" />
        {t('ownWallet.connect.never', {
          defaultValue: 'Gasless will never ask for your recovery phrase or private key.',
        })}
      </p>
    </div>
  )
}

function WalletConnectPairing({ uri, mobile, telegram, onPick }: {
  uri: string
  mobile: boolean
  telegram: boolean
  onPick: (wallet: WcWallet) => void
}) {
  const { t } = useTranslation()
  const { copy } = useCopyToClipboard()

  return (
    <div className="rounded-lg border p-3 space-y-3" data-testid="wc-pairing">
      {!mobile && (
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-md bg-white p-2">
            <QRCode value={uri} size={192} />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            {t('ownWallet.connect.wcScan', { defaultValue: 'Scan with your wallet app (WalletConnect).' })}
          </p>
        </div>
      )}
      {mobile && (
        <div className="space-y-2">
          {WC_WALLETS.filter(w => w.universalLink).map(wallet => (
            <Button key={wallet.id} variant="outline" className="w-full justify-between" onClick={() => onPick(wallet)}>
              {wallet.name}
              <ExternalLink className="size-4" />
            </Button>
          ))}
          <p className="text-xs text-muted-foreground">
            {telegram
              ? t('ownWallet.connect.wcReturnTelegram', { defaultValue: 'Approve in the wallet, then come back to Telegram. This screen continues by itself.' })
              : t('ownWallet.connect.wcReturn', { defaultValue: 'Approve in the wallet, then come back to this page.' })}
          </p>
        </div>
      )}
      <Button variant="ghost" size="sm" className="w-full gap-2" onClick={() => copy(uri)}>
        <Copy className="size-4" />
        {t('ownWallet.connect.copyLink', { defaultValue: 'Copy connection link' })}
      </Button>
    </div>
  )
}

function OpenInWalletRow({ kind, mobile }: { kind: Exclude<ExternalSignerKind, 'walletconnect'>, mobile: boolean }) {
  const { t } = useTranslation()
  const { copy } = useCopyToClipboard()
  const link = mobile ? dappBrowserLink(kind, connectPageUrl(kind)) : undefined

  return (
    <div className={cn('flex items-center gap-2')}>
      <Button
        variant="outline"
        className="flex-1 justify-between"
        onClick={() => openExternalLink(link ?? WALLET_HOMEPAGES[kind])}
      >
        {link
          ? t('ownWallet.connect.openWallet', { wallet: WALLET_LABELS[kind], defaultValue: `Open in ${WALLET_LABELS[kind]}` })
          : t('ownWallet.connect.getWallet', { wallet: WALLET_LABELS[kind], defaultValue: `Get ${WALLET_LABELS[kind]}` })}
        <ExternalLink className="size-4" />
      </Button>
      {mobile && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('ownWallet.connect.copyPageLink', { defaultValue: 'Copy page link' })}
          onClick={() => copy(connectPageUrl(kind))}
        >
          <Copy className="size-4" />
        </Button>
      )}
    </div>
  )
}
