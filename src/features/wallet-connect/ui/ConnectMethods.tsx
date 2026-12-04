import type { ExternalSignerKind, WcWallet } from '@/kernel/signer'
import type { ReactNode } from 'react'
import type { ConnectState } from '../model/useConnectWallet'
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
import { hapticImpact, hapticNotify, openExternalLink } from '@/shared/lib/telegram'
import { ErrorState } from '@/shared/ui/error-state'
import { Button, ButtonCell, Cell, Navigation, Section, Spinner, Subheadline } from '@telegram-apps/telegram-ui'
import { Check, Copy, ExternalLink, QrCode, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useConnectWallet } from '../model/useConnectWallet'
import { connectPageUrl, INJECTED_KINDS, isMobileDevice, WALLET_LABELS } from '../model/wallets'
import { WalletMark } from './WalletMark'

const ERROR_TEXT: Record<string, string> = {
  WALLET_REJECTED: 'You declined the connection in your wallet.',
  WALLET_NOT_CONNECTED: 'The wallet did not connect. Unlock it and try again.',
  WALLET_UNSUPPORTED: 'This connection method is not available.',
  WALLET_TIMEOUT: 'The wallet did not answer in time.',
}

export interface ConnectMethodsProps {
  /** Analytics: where the user came from (onboarding, switcher, setup, deeplink). */
  entry: string
  /** From a wallet DApp browser deep link: connect this wallet right away. */
  autoKind?: ExternalSignerKind
  /** Reconnecting an existing wallet of this kind. */
  reconnectKind?: ExternalSignerKind
  /** Reconnecting: the address the wallet must come back on. */
  reconnectAddress?: string
  /** Called after the wallet was added. Default: go Home. */
  onConnected?: (address: string) => void
  /** DEV gallery only: start in this state (e.g. a QR code on screen). */
  previewState?: ConnectState
}

function MethodIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link [&_svg]:size-5">
      {children}
    </span>
  )
}

function Header({ children }: { children: string }) {
  return <Section.Header className="[&_*]:!normal-case">{children}</Section.Header>
}

function Footer({ children }: { children: ReactNode }) {
  return <Section.Footer><span className="text-ds-text-secondary">{children}</span></Section.Footer>
}

/**
 * Ways to connect a wallet (spec 015), shared by the connect sheet and the
 * /connect-wallet page:
 * - wallets found in this browser (TronLink extension, a wallet's DApp browser);
 * - WalletConnect: a QR code on a computer, the wallet apps on a phone;
 * - "Open in TokenPocket / OKX / Bitget / TronLink" links on a phone, "Get …"
 *   on a computer;
 * - the trust line: Gasless never asks for the recovery phrase.
 */
export function ConnectMethods({ entry, autoKind, reconnectKind, reconnectAddress, onConnected, previewState }: ConnectMethodsProps) {
  const { t } = useTranslation()
  const { state, connect, reset } = useConnectWallet(reconnectKind ? 'reconnect' : entry, onConnected, previewState)
  const [injected, setInjected] = useState(() => detectInjected())
  // A ref: read when pairing finishes, after the user picked the wallet app.
  const wcWallet = useRef<WcWallet['id']>()
  const connectOptions = useMemo(() => ({
    getWcWalletId: () => wcWallet.current,
    expectedAddress: reconnectAddress,
  }), [reconnectAddress])

  // Leaving cancels a pending attempt (no late jump to Home).
  useEffect(() => reset, [reset])
  const wcForced = !!previewState
  const mobile = useMemo(isMobileDevice, [])
  const telegram = isTelegramRuntime()
  const wcEnabled = isWalletConnectConfigured() || wcForced
  const autoStarted = useRef(false)
  const { copy, isCopied } = useCopyToClipboard()
  // Its own state: the two copy buttons must not show each other's "Copied".
  const pageCopy = useCopyToClipboard()

  // Extensions inject after load; check again a few times, and whenever the
  // user comes back (e.g. after installing one).
  useEffect(() => {
    const recheck = () => setInjected(detectInjected())
    const timers = [300, 1000, 2500].map(ms => setTimeout(recheck, ms))
    const onVisible = () => document.visibilityState === 'visible' && recheck()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', recheck)
    return () => {
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', recheck)
    }
  }, [])

  useEffect(() => {
    if (autoStarted.current || !autoKind || autoKind === 'walletconnect' || !injected[autoKind])
      return
    autoStarted.current = true
    void connect(autoKind, connectOptions)
  }, [autoKind, connect, connectOptions, injected])

  useEffect(() => {
    if (state.status === 'error')
      hapticNotify('error')
  }, [state.status])

  const busy = state.status === 'connecting'
  const detected = INJECTED_KINDS.filter(kind => injected[kind])
  const notDetected = INJECTED_KINDS.filter(kind => !injected[kind])
  const wcUri = state.status === 'connecting' && state.kind === 'walletconnect' ? state.uri : undefined
  const appLinks = mobile || telegram

  const start = (kind: ExternalSignerKind) => {
    hapticImpact('light')
    void connect(kind, connectOptions)
  }

  return (
    <div className="flex flex-col gap-5 [&>section]:!m-0" data-testid="connect-methods">
      {state.status === 'error' && (
        <ErrorState
          title={t('ownWallet.connect.errorTitle', { wallet: WALLET_LABELS[state.kind], defaultValue: '{{wallet}} did not connect' })}
          // A reconnect on the wrong account carries its own words ("Switch it to …").
          description={reconnectAddress && state.message && state.code === 'WALLET_NOT_CONNECTED'
            ? state.message
            : t(`ownWallet.connect.error.${state.code}`, { defaultValue: ERROR_TEXT[state.code] ?? 'Could not connect the wallet.' })}
          error={{ code: state.code, operationId: '', serverMessage: undefined, outcomeUnknown: false }}
          actions={<Button mode="bezeled" size="m" onClick={() => start(state.kind)}>{t('ownWallet.connect.tryAgain', { defaultValue: 'Try again' })}</Button>}
        />
      )}

      {detected.length > 0 && (
        <Section header={<Header>{t('ownWallet.connect.detected', { defaultValue: 'Found on this device' })}</Header>}>
          {detected.map((kind) => {
            const connecting = busy && state.kind === kind
            return (
              <Cell
                key={kind}
                Component="button"
                type="button"
                className="w-full text-left"
                disabled={busy}
                before={<WalletMark id={kind} />}
                subtitle={(
                  <span className="text-ds-text-secondary">
                    {connecting
                      ? t('ownWallet.connect.approveIn', { wallet: WALLET_LABELS[kind], defaultValue: 'Approve in {{wallet}}…' })
                      : mobile
                        ? t('ownWallet.connect.inAppBrowser', { defaultValue: 'Ready · this app\'s browser' })
                        : t('ownWallet.connect.extension', { defaultValue: 'Ready · browser extension' })}
                  </span>
                )}
                after={connecting ? <Spinner size="s" /> : <Navigation />}
                onClick={() => start(kind)}
                data-testid={`connect-${kind}`}
              >
                {WALLET_LABELS[kind]}
              </Cell>
            )
          })}
        </Section>
      )}

      {wcEnabled && (
        <Section
          header={<Header>{t('ownWallet.connect.wcHeader', { defaultValue: 'Any wallet app' })}</Header>}
          footer={wcUri && mobile
            ? (
                <Footer>
                  {telegram
                    ? t('ownWallet.connect.wcReturnTelegram', { defaultValue: 'Approve in the wallet, then come back to Telegram. This screen continues by itself.' })
                    : t('ownWallet.connect.wcReturn', { defaultValue: 'Approve in the wallet, then come back to this page.' })}
                </Footer>
              )
            : undefined}
        >
          {[
            wcUri && (
              <Cell
                key="waiting"
                multiline
                before={<span className="flex size-10 items-center justify-center"><Spinner size="m" className="!text-ds-link" /></span>}
                subtitle={(
                  <span className="text-ds-text-secondary">
                    {mobile
                      ? t('ownWallet.connect.waitingPick', { defaultValue: 'Pick your wallet app and approve there' })
                      : t('ownWallet.connect.waitingScan', { defaultValue: 'Scan the code, then approve in the wallet' })}
                  </span>
                )}
                aria-live="polite"
                data-testid="wc-waiting"
              >
                {t('ownWallet.connect.waiting', { defaultValue: 'Waiting for approval' })}
              </Cell>
            ),
            !wcUri && (
              <Cell
                multiline
                key="wc"
                Component="button"
                type="button"
                className="w-full text-left"
                disabled={busy}
                before={<MethodIcon><QrCode /></MethodIcon>}
                subtitle={(
                  <span className="text-ds-text-secondary">
                    {busy && state.kind === 'walletconnect'
                      ? t('ownWallet.connect.preparing', { defaultValue: 'Preparing…' })
                      : mobile
                        ? t('ownWallet.connect.wcMobile', { defaultValue: 'Trust Wallet, SafePal, Bitget and more' })
                        : t('ownWallet.connect.wcDesktop', { defaultValue: 'Scan a QR code with your phone wallet' })}
                  </span>
                )}
                after={busy && state.kind === 'walletconnect' ? <Spinner size="s" /> : <Navigation />}
                onClick={() => start('walletconnect')}
                data-testid="connect-walletconnect"
              >
                WalletConnect
              </Cell>
            ),
            wcUri && !mobile && (
              <div key="qr" className="flex flex-col items-center gap-3 px-4 py-5" data-testid="wc-pairing">
                {/* White on purpose: QR codes need a light quiet zone to scan in dark mode. */}
                <div className="rounded-2xl bg-white p-3 shadow-e1">
                  <QRCode value={wcUri} size={200} />
                </div>
                <Subheadline level="1" Component="p" className="max-w-72 text-center text-ds-text-secondary">
                  {t('ownWallet.connect.wcScan', { defaultValue: 'Open Trust Wallet, SafePal or another wallet on your phone and scan this code.' })}
                </Subheadline>
              </div>
            ),
            ...(wcUri && mobile
              ? WC_WALLETS.filter(w => w.universalLink).map(wallet => (
                  <Cell
                    key={wallet.id}
                    Component="button"
                    type="button"
                    className="w-full text-left"
                    before={<WalletMark id={wallet.id} />}
                    after={<ExternalLink className="size-5 text-ds-text-secondary" aria-hidden />}
                    onClick={() => {
                      hapticImpact('light')
                      wcWallet.current = wallet.id
                      openExternalLink(wcPairingLink(wallet, wcUri))
                    }}
                    data-testid={`wc-open-${wallet.id}`}
                  >
                    {wallet.name}
                  </Cell>
                ))
              : []),
            wcUri && (
              <ButtonCell
                key="copy"
                before={isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
                onClick={() => copy(wcUri, 2000)}
              >
                {isCopied ? t('shared.copied', 'Copied') : t('ownWallet.connect.copyLink', { defaultValue: 'Copy connection link' })}
              </ButtonCell>
            ),
          ].filter(Boolean)}
        </Section>
      )}

      {busy && (
        <Button mode="gray" size="l" stretched onClick={reset} data-testid="connect-cancel">
          {t('ownWallet.prompt.cancel', { defaultValue: 'Cancel' })}
        </Button>
      )}

      {notDetected.length > 0 && !wcUri && (
        <Section
          header={(
            <Header>
              {appLinks
                ? t('ownWallet.connect.openInApp', { defaultValue: 'Open Gasless in a wallet app' })
                : t('ownWallet.connect.install', { defaultValue: 'No browser wallet yet?' })}
            </Header>
          )}
          // One explanation for the whole list, not the same subtitle on every row.
          footer={(
            <Footer>
              {appLinks
                ? telegram
                  ? t('ownWallet.connect.telegramHint', { defaultValue: 'Each wallet app opens Gasless in its own browser. Connect there to send from that app.' })
                  : t('ownWallet.connect.appHint', { defaultValue: 'The wallet opens Gasless in its own browser, where you connect and sign.' })
                : t('ownWallet.connect.getWalletHint', { defaultValue: 'Install, then come back here.' })}
            </Footer>
          )}
        >
          {notDetected.map((kind) => {
            const link = appLinks ? dappBrowserLink(kind, connectPageUrl(kind)) : undefined
            return (
              <Cell
                key={kind}
                Component="button"
                type="button"
                className="w-full text-left"
                before={<WalletMark id={kind} />}
                after={<ExternalLink className="size-5 text-ds-text-secondary" aria-hidden />}
                onClick={() => {
                  hapticImpact('light')
                  openExternalLink(link ?? WALLET_HOMEPAGES[kind])
                }}
                data-testid={`open-${kind}`}
              >
                {link
                  ? t('ownWallet.connect.openWallet', { wallet: WALLET_LABELS[kind], defaultValue: 'Open in {{wallet}}' })
                  : t('ownWallet.connect.getWallet', { wallet: WALLET_LABELS[kind], defaultValue: 'Get {{wallet}}' })}
              </Cell>
            )
          })}
          {appLinks
            ? [
                <ButtonCell
                  key="copy-page"
                  before={pageCopy.isCopied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  onClick={() => pageCopy.copy(`${window.location.origin}/connect-wallet`, 2000)}
                >
                  {pageCopy.isCopied ? t('shared.copied', 'Copied') : t('ownWallet.connect.copyPageLink', { defaultValue: 'Copy page link' })}
                </ButtonCell>,
              ]
            : []}
        </Section>
      )}

      <Subheadline level="2" Component="p" className="px-4 text-center text-ds-text-secondary">
        <ShieldCheck className="mr-1.5 inline-block size-4 align-[-3px] text-ds-success" aria-hidden />
        {t('ownWallet.connect.neverPhrase', { defaultValue: 'Gasless never asks for your recovery phrase.' })}
      </Subheadline>
    </div>
  )
}
