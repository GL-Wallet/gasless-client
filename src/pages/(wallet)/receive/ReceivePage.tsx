import type { ReactNode } from 'react'
import type { DepositWatch } from './useDepositWatch'
import type { ReceiveMethod } from '@/shared/constants/routes'
import { Button, IconButton, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { CircleCheck, Clock, Copy, ExternalLink, QrCode, Share, TriangleAlert } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Trans, useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { feeIsInTrx } from '@/shared/config/features'
import { LINKS } from '@/shared/config/links'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { track } from '@/shared/lib/analytics'
import { DURATION, EASE_EXIT, SPRING } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, openExternalLink, shareURL } from '@/shared/lib/telegram'
import { InsetSection, NavCell, NumberedCell } from '@/shared/ui/walt'
import { shareAddressWithFriend } from '@/widgets/receive-methods'
import { DepositCelebration, WaitingRow } from './DepositStatus'
import { ExchangeGuide } from './ExchangeGuide'
import { returnToOrigin } from './origin'
import { useDepositWatch } from './useDepositWatch'
import './receive-life.css'

export type ReceiveSource = 'post_create' | 'post_import' | 'home' | 'empty_state' | 'asset'

const SOURCES: ReceiveSource[] = ['post_create', 'post_import', 'home', 'empty_state', 'asset']
const METHODS: ReceiveMethod[] = ['exchange', 'wallet', 'friend', 'buy']

function useReceiveSource(fallback: ReceiveSource): ReceiveSource {
  const value = new URLSearchParams(useSearch()).get('source')
  return SOURCES.find(s => s === value) ?? fallback
}

/** USDT and TRX side by side: one TRON address takes both. A soft ring breathes while we wait. */
function TronCoins({ waiting }: { waiting: boolean }) {
  return (
    <span className="rl-coins" data-waiting={waiting || undefined}>
      <img src="/icons/usdt.png" alt="" className="rl-coin" />
      <img src="/icons/tron.png" alt="" className="rl-coin rl-coin--back" />
    </span>
  )
}

/** "TRON (TRC-20)" highlighted inside a step: the one choice that loses funds when wrong. */
const NET = <b className="rl-net" />

/**
 * Receive: the address page (Walt ref-16/18) for one way in, picked on the
 * method hub. "From an exchange" swaps the address card and steps for its own
 * step guide (ExchangeGuide); the deposit watch and notes stay the same. One TRON address takes USDT and TRX, so there is no token or
 * network step: the page names both and warns "only on TRON (TRC-20)". Then
 * the address with Copy and a round QR toggle, the steps for the chosen method,
 * the facts, "Waiting for your deposit" (live), and "Important to know". When a
 * deposit lands the page turns into the celebration; "Done" returns to where
 * Receive was opened (the setup checklist, Home...).
 */
export function ReceivePage({ fallbackSource = 'home' }: { fallbackSource?: ReceiveSource }) {
  const wallet = useWallet()
  const source = useReceiveSource(fallbackSource)
  const isSetup = source === 'post_create' || source === 'post_import'
  const { copy } = useCopyToClipboard()
  const { t } = useTranslation()
  const query = new URLSearchParams(useSearch())
  const method: ReceiveMethod = METHODS.find(m => m === query.get('method')) ?? 'wallet'
  const back = query.get('back')
  const depth = query.get('depth') === '2' ? 2 : 1
  // From another wallet the QR is the usual way in: open from the start.
  const [qrOpen, setQrOpen] = useState(method === 'wallet')

  const watched = useDepositWatch(wallet?.address ?? '')
  // Dev and mock captures only: show the "received" state without a real deposit.
  const deposit: DepositWatch = import.meta.env.DEV && query.get('deposit') === 'received'
    ? { status: 'received', amount: 50, token: 'USDT' }
    : watched

  useEffect(() => {
    track('receive_viewed', { source, method })
  }, [source, method])

  useEffect(() => {
    if (!wallet)
      navigate(ROUTES.WALLET_SETUP, { replace: true })
  }, [wallet])

  if (!wallet)
    return null

  if (deposit.status === 'received') {
    return (
      <div className="flex w-full flex-1 flex-col">
        <DepositCelebration
          amount={deposit.amount}
          token={deposit.token}
          address={wallet.address}
          onDone={() => returnToOrigin(back, depth)}
        />
      </div>
    )
  }

  const handleCopy = () => {
    void copy(wallet.address, 2500)
    hapticNotify('success')
    // Walt ref-17: an elevated 48 pt card, 24 pt glyph, left-aligned 15 pt sentence.
    toast(t('receive.page.copiedToastWalt', 'Address copied to clipboard.'), {
      id: 'address-copied',
      icon: <Copy className="size-6 shrink-0" aria-hidden />,
      className: 'walt-toast',
      style: { width: 'calc(100vw - 32px)', maxWidth: 'none', minHeight: 48, borderRadius: 14, padding: 12, justifyContent: 'flex-start', textAlign: 'left' },
    })
  }

  const share = () => shareAddressWithFriend(wallet.address, t('receive.friend.shareText', 'Send me USDT on TRON (TRC-20) to this address:'))
  const arrival = { icon: <Clock className="size-[18px]" />, title: t('receive.steps.arrives', 'It arrives in about 1 minute'), subtitle: t('receive.steps.arrivesSub', 'This page updates by itself.') }
  // The exchange has its own guide (ExchangeGuide).
  const STEPS: Record<Exclude<ReceiveMethod, 'exchange'>, { header: string, steps: { title: ReactNode, subtitle?: ReactNode, icon?: ReactNode, after?: ReactNode }[] }> = {
    wallet: {
      header: t('receive.steps.walletTitle', 'Send from another wallet'),
      steps: [
        { title: t('receive.steps.scan', 'Scan the QR or copy the address') },
        {
          title: t('receive.steps.send', 'Send USDT or TRX'),
          subtitle: <Trans i18nKey="receive.steps.sendSub" defaults="Make sure your wallet sends on <b>TRON (TRC-20)</b>." components={{ b: NET }} />,
        },
        arrival,
      ],
    },
    friend: {
      header: t('receive.steps.friendTitle', 'Ask a friend'),
      steps: [
        {
          title: t('receive.steps.share', 'Share your address'),
          subtitle: t('receive.steps.shareSub', 'Your friend gets it in Telegram.'),
          after: <Button mode="bezeled" size="s" onClick={share}>{t('receive.steps.shareButton', 'Share')}</Button>,
        },
        {
          title: t('receive.steps.friendSends', 'Your friend sends USDT'),
          subtitle: <Trans i18nKey="receive.steps.friendSendsSub" defaults="On <b>TRON (TRC-20)</b>, from any wallet or exchange." components={{ b: NET }} />,
        },
        arrival,
      ],
    },
    buy: {
      header: t('receive.steps.buyTitle', 'Buy USDT'),
      steps: [
        { title: t('receive.steps.buy', 'Buy USDT on an exchange or P2P'), subtitle: t('receive.steps.buySub', 'Gasless does not sell crypto. Use an exchange you trust, such as Binance, Bybit or OKX.') },
        {
          title: t('receive.steps.buyWithdraw', 'Withdraw it to this address'),
          subtitle: <Trans i18nKey="receive.steps.network" defaults="Choose the network <b>TRON (TRC-20)</b>. A wrong network loses the funds." components={{ b: NET }} />,
        },
        arrival,
      ],
    },
  }
  const isExchange = method === 'exchange'
  const plan = STEPS[isExchange ? 'wallet' : method]

  const facts = [
    { key: 'network', label: t('receive.facts.network', 'Network'), value: t('receive.facts.networkValueWalt', 'Tron (TRC20)') },
    { key: 'arrival', label: t('receive.facts.arrivalEst', 'Est. arrival time'), value: t('receive.facts.arrivalValueWalt', 'Up to 1 minute') },
    { key: 'fee', label: t('receive.facts.fee', 'Fee to receive'), value: t('receive.facts.feeValue', 'None') },
  ]

  const notes = [
    t('receive.notes.tokens', 'Only USDT and TRX on the TRON network arrive here. Other tokens and networks are lost.'),
    t('receive.notes.check', 'Before you share it, check the first and last characters of the address.'),
    feeIsInTrx() && t('receive.notes.fee', 'Sending USDT later costs a network fee of about $1 in TRX.'),
  ].filter(Boolean) as string[]

  return (
    // [&>*]:shrink-0: the page is a flex column in a min-height frame; without it the
    // address card shrinks and clips its buttons.
    <div className="rl-page flex w-full flex-col gap-5 [&>*]:shrink-0">
      <header className="relative flex flex-col items-center gap-4 pt-6 text-center">
        <span aria-hidden className="rl-ambient" />
        {isSetup && (
          <Subheadline level="1" Component="p" className="inline-flex items-center gap-1 text-ds-success">
            <CircleCheck className="size-4" aria-hidden />
            {t(`receive.setup.badge.${source}`)}
          </Subheadline>
        )}
        <TronCoins waiting />
        <div className="flex flex-col gap-2">
          <Title level="1" weight="1" Component="h1" className="text-ds-text">
            {isExchange ? t('receive.exchange.title', 'Withdraw from an exchange') : t('receive.page.titleTron', 'Your TRON address')}
          </Title>
          <Text Component="p" className="mx-auto max-w-80 text-ds-text-secondary">
            {isExchange
              ? t('receive.exchange.subtitle', 'Four steps in your exchange app. USDT lands here about a minute after the exchange sends it.')
              : t('receive.page.subtitleTron', 'Receive USDT and TRX on TRON (TRC‑20)')}
          </Text>
        </div>
        {/* The exchange guide has its own, larger network warning. */}
        {!isExchange && (
          <Subheadline level="1" Component="p" className="rl-warning">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            <span><Trans i18nKey="receive.page.warningTron" defaults="Send only on <b>TRON (TRC-20)</b>. Other networks lose the funds." components={{ b: <strong /> }} /></span>
          </Subheadline>
        )}
      </header>

      {isExchange && <ExchangeGuide address={wallet.address} onCopy={handleCopy} arrival={arrival} />}

      {/* Walt ref-16 / ref-18: the address (or the QR in its place), Copy + a round QR toggle. */}
      {!isExchange && (
        <section aria-label={t('receive.page.addressLabel', 'Your TRON address')} className="walt-card p-4">
          <AnimatePresence initial={false}>
            {qrOpen && (
              <m.div
                key="qr"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0, transition: { duration: DURATION.exit, ease: EASE_EXIT } }}
                transition={SPRING.layout}
                className="flex justify-center overflow-hidden"
              >
                {/* White quiet zone in both themes so the code always scans. */}
                <m.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ ...SPRING.pop, delay: 0.06 }}
                  /* kit-exception: the QR quiet zone must stay white in both themes */
                  className="mb-1 rounded-tile bg-white p-2.5"
                >
                  <QRCode value={wallet.address} size={220} aria-label={t('receive.page.qrLabel', 'QR code of your address')} />
                </m.div>
              </m.div>
            )}
          </AnimatePresence>
          <Text Component="p" className="tabular mx-auto max-w-[18ch] select-all break-all py-1 text-center font-mono text-ds-text">
            {wallet.address}
          </Text>
          <div className="mt-4 flex items-center gap-3">
            <Button
              mode="filled"
              size="l"
              stretched
              className="walt-copy-pill"
              before={<Copy className="size-5" aria-hidden />}
              onClick={handleCopy}
            >
              {t('receive.page.copy', 'Copy address')}
            </Button>
            <IconButton
              mode="bezeled"
              size="l"
              className="walt-qr-toggle"
              aria-label={t(qrOpen ? 'receive.page.hideQr' : 'receive.page.showQr', qrOpen ? 'Hide QR code' : 'Show QR code')}
              aria-expanded={qrOpen}
              onClick={() => {
                hapticSelection()
                setQrOpen(o => !o)
              }}
            >
              <QrCode className="size-6" />
            </IconButton>
          </div>
        </section>

      )}

      {/* The chosen way in, step by step (Walt "How it works"). */}
      {!isExchange && (
        <InsetSection header={plan.header} data-testid="receive-steps">
          {[
            ...plan.steps.map((s, i) => (
              <NumberedCell key={i} n={s.icon ? undefined : i + 1} icon={s.icon} title={s.title} subtitle={s.subtitle} after={s.after} />
            )),
            method === 'buy' && LINKS.buy && (
              <NavCell
                key="where"
                Component="button"
                type="button"
                className="w-full text-left"
                before={<span aria-hidden className="walt-number"><ExternalLink className="size-[18px]" /></span>}
                onClick={() => openExternalLink(LINKS.buy!)}
              >
                <span className="text-ds-link">{t('receive.steps.whereToBuy', 'Where to buy USDT')}</span>
              </NavCell>
            ),
          ].filter(Boolean)}
        </InsetSection>
      )}

      <WaitingRow ready={deposit.ready} />

      {/* Walt ref-16 info card: compact label / value rows, 15 pt. */}
      <Section>
        <div className="flex flex-col gap-3 px-4 py-3.5">
          {facts.map(f => (
            <div key={f.key} className="flex items-baseline justify-between gap-3">
              <Subheadline level="1" Component="span" className="text-ds-text-secondary">{f.label}</Subheadline>
              <Subheadline level="1" Component="span" className="text-right text-ds-text">{f.value}</Subheadline>
            </div>
          ))}
        </div>
      </Section>

      {/* Walt "Important to know": header outside, bullets in a card. */}
      <InsetSection className="walt-header-17 mt-1" header={t('receive.notes.title', 'Important to know')}>
        <div role="list" className="flex flex-col gap-3.5 py-3.5 pl-5 pr-4">
          {notes.map(note => (
            <div role="listitem" key={note} className="flex gap-3">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-ds-text-secondary" />
              <Subheadline level="1" Component="span" className="text-ds-text">{note}</Subheadline>
            </div>
          ))}
        </div>
      </InsetSection>

      <NotificationsPromptCard />

      <div className="flex flex-col gap-4">
        {isSetup
          ? (
              <Button
                mode="plain"
                size="l"
                stretched
                className="!h-[50px] !rounded-full"
                onClick={() => {
                  document.getElementById('root')?.scrollTo(0, 0)
                  navigate(ROUTES.HOME)
                }}
              >
                {t('receive.page.toWallet')}
              </Button>
            )
          : null}
        <Button mode="plain" size="l" stretched className="!min-h-11" before={<Share className="size-5" aria-hidden />} onClick={() => shareURL(wallet.address)}>
          {t('receive.page.share', 'Share address')}
        </Button>
      </div>
    </div>
  )
}
