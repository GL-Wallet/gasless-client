import type { DepositWatch } from './useDepositWatch'
import { useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { feeIsInTrx } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { track } from '@/shared/lib/analytics'
import { DURATION, EASE_EXIT, SPRING, useReducedMotion } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, shareURL } from '@/shared/lib/telegram'
import { formatAmount } from '@/shared/ui/amount'
import { CoinRain } from '@/shared/ui/coin-rain'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection } from '@/shared/ui/walt'
import { Avatar, Button, Cell, IconButton, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { CircleCheck, Copy, QrCode, Share } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Trans, useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { useDepositWatch } from './useDepositWatch'

export type ReceiveSource = 'post_create' | 'post_import' | 'home' | 'empty_state' | 'asset'

const SOURCES: ReceiveSource[] = ['post_create', 'post_import', 'home', 'empty_state', 'asset']

function useReceiveSource(fallback: ReceiveSource): ReceiveSource {
  const value = new URLSearchParams(useSearch()).get('source')
  return SOURCES.find(s => s === value) ?? fallback
}

type ReceiveToken = 'USDT' | 'TRX'

const COIN: Record<ReceiveToken, string> = { USDT: '/icons/usdt.png', TRX: '/icons/tron.png' }

/** Coin with a small TRON badge: the network is part of the picture. */
function TokenNetworkBadge({ token }: { token: ReceiveToken }) {
  return (
    <span className="relative inline-flex">
      <img src={COIN[token]} alt="" className="size-[72px] rounded-full" />
      {token === 'USDT' && (
        <img
          src={COIN.TRX}
          alt=""
          className="absolute -bottom-0.5 -right-0.5 size-6 rounded-full ring-[3px] ring-[var(--ds-bg)]"
        />
      )}
    </span>
  )
}

/**
 * Receive. Job: "get money into this wallet without losing it". A page, not a
 * sheet (Telegram Wallet): the token and its network up front, a bold network
 * warning, the full address with Copy as the one primary action, the QR behind
 * a toggle (most deposits come from a pasted address), the facts that prevent
 * mistakes, and a short "Important to know" list. Right after setup it is the
 * first-deposit step and also offers "Go to wallet".
 */
export function ReceivePage({ fallbackSource = 'home' }: { fallbackSource?: ReceiveSource }) {
  const wallet = useWallet()
  const source = useReceiveSource(fallbackSource)
  const isSetup = source === 'post_create' || source === 'post_import'
  const { copy } = useCopyToClipboard()
  const { t } = useTranslation()
  const query = new URLSearchParams(useSearch())
  const token: ReceiveToken = query.get('token') === 'TRX' ? 'TRX' : 'USDT'
  const exchangeTips = query.get('tips') === 'exchange'
  const [qrOpen, setQrOpen] = useState(false)
  // The QR card grows in height (the one layout animation we allow: one small
  // card, 200 ms). Reduced motion: it appears at once.
  const reduceMotion = useReducedMotion()

  const watched = useDepositWatch(wallet?.address ?? '', token)
  // Dev and mock captures only: show the "received" state without a real deposit.
  const deposit: DepositWatch = import.meta.env.DEV && query.get('deposit') === 'received'
    ? { status: 'received', amount: 25 }
    : watched

  useEffect(() => {
    track('receive_viewed', { source })
  }, [source])

  useEffect(() => {
    if (!wallet)
      navigate(ROUTES.WALLET_SETUP, { replace: true })
  }, [wallet])

  if (!wallet)
    return null

  const handleCopy = () => {
    void copy(wallet.address, 2500)
    hapticNotify('success')
    // Walt ref-17: an elevated 48 pt card, 24 pt glyph, left-aligned 15 pt sentence.
    // The button label stays as it is; the toast is the only confirmation.
    toast(t('receive.page.copiedToastWalt', 'Address copied to clipboard.'), {
      id: 'address-copied',
      icon: <Copy className="size-6 shrink-0" aria-hidden />,
      className: 'walt-toast',
      style: { width: 'calc(100vw - 32px)', maxWidth: 'none', minHeight: 48, borderRadius: 14, padding: 12, justifyContent: 'flex-start', textAlign: 'left' },
    })
  }

  const facts = [
    { key: 'network', label: t('receive.facts.network', 'Network'), value: t('receive.facts.networkValueWalt', 'Tron (TRC20)') },
    { key: 'arrival', label: t('receive.facts.arrivalEst', 'Est. arrival time'), value: t('receive.facts.arrivalValueWalt', 'Up to 1 minute') },
    { key: 'fee', label: t('receive.facts.fee', 'Fee to receive'), value: t('receive.facts.feeValue', 'None') },
  ]

  const notes = [
    t('receive.notes.check', 'Before you share it, check the first and last characters of the address.'),
    feeIsInTrx() && t('receive.notes.fee', 'Sending USDT later costs a network fee of about $1 in TRX.'),
  ].filter(Boolean) as string[]

  return (
    // [&>*]:shrink-0: the page is a flex column in a min-height frame; without it the
    // address card shrinks and clips its buttons.
    <div className="flex w-full flex-col gap-5 [&>*]:shrink-0">
      {/* Walt ref-16: 72 pt coin + 24 pt network badge, 28 bold title, 17 warning. */}
      <header className="flex flex-col items-center gap-4 pt-6 text-center">
        {isSetup && (
          <Subheadline level="1" Component="p" className="inline-flex items-center gap-1 text-ds-success">
            <CircleCheck className="size-4" aria-hidden />
            {t(`receive.setup.badge.${source}`)}
          </Subheadline>
        )}
        <TokenNetworkBadge token={token} />
        <div className="flex flex-col gap-4">
          <Title level="1" weight="1" Component="h1" className="text-ds-text">
            {t('receive.page.titleToken', { defaultValue: 'Your {{token}} address', token })}
          </Title>
          <Text Component="p" className="mx-auto max-w-80 text-ds-text">
            <Trans
              i18nKey="receive.page.warningWalt"
              defaults="Send only <b>{{token}}</b> in <b>TRON (TRC-20)</b>. Otherwise you might lose your funds."
              values={{ token }}
              components={{ b: <strong /> }}
            />
          </Text>
        </div>
      </header>

      {/* Walt ref-16 / ref-18: the address (or the QR in its place), Copy + a round QR toggle. */}
      <section aria-label={t('receive.page.addressLabel', 'Your TRON address')} className="overflow-hidden rounded-input bg-ds-surface p-4">
        <AnimatePresence initial={false}>
          {qrOpen && (
            <m.div
              key="qr"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0, transition: reduceMotion ? { duration: 0 } : { duration: DURATION.exit, ease: EASE_EXIT } }}
              transition={reduceMotion ? { duration: 0 } : SPRING.layout}
              className="flex justify-center overflow-hidden"
            >
              {/* White quiet zone in both themes so the code always scans. */}
              <m.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.08, duration: 0.12 }}
                /* kit-exception: the QR quiet zone must stay white in both themes */
                className="mb-1 rounded-2xl bg-white p-2.5"
              >
                <QRCode value={wallet.address} size={260} aria-label={t('receive.page.qrLabel', 'QR code of your address')} />
              </m.div>
            </m.div>
          )}
        </AnimatePresence>
        {/* Walt ref-18: the QR takes the address's place. */}
        {!qrOpen && (
          <Text Component="p" className="tabular mx-auto max-w-[18ch] select-all break-all py-1 text-center font-mono text-ds-text">
            {wallet.address}
          </Text>
        )}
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

      {/* Deposit status: a compact 56 pt row under the details; success-tinted once it lands. */}
      {/* The same coin rain as Home's "money arrived". */}
      <CoinRain playKey={deposit.status === 'received' ? `deposit-${deposit.amount}` : null} />
      <div aria-live="polite" className={deposit.status === 'received' ? 'walt-received' : 'walt-card'}>
        <Cell
          className="!min-h-14 !bg-transparent"
          before={<Sticker name={deposit.status === 'received' ? STICKER_FOR.depositReceived : STICKER_FOR.depositWaiting} size={32} />}
          subtitle={deposit.status === 'received'
            ? t('receive.deposit.receivedSub', 'It is in your wallet now.')
            : undefined}
        >
          {deposit.status === 'received'
            ? <span className="walt-amount-17">{t('receive.deposit.received', { defaultValue: '{{amount}} {{token}} received', amount: formatAmount(deposit.amount), token })}</span>
            : t('receive.deposit.waiting', 'Waiting for your deposit')}
        </Cell>
      </div>

      {exchangeTips && (
        <InsetSection header={t('receive.tips.title', 'Withdrawing from an exchange')}>
          {[
            t('receive.tips.network', 'Choose the TRC-20 (TRON) network in the withdrawal form.'),
            t('receive.tips.paste', 'Paste this address and compare the first and last characters.'),
            t('receive.tips.test', 'For a large amount, send a small test first.'),
          ].map((tip, i) => (
            <Cell
              key={tip}
              multiline
              before={<Avatar size={28} aria-hidden acronym={String(i + 1)} />}
            >
              <Subheadline level="1" className="text-ds-text">{tip}</Subheadline>
            </Cell>
          ))}
        </InsetSection>
      )}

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
        {isSetup || deposit.status === 'received'
          ? (
              <Button
                mode={deposit.status === 'received' ? 'filled' : 'plain'}
                size="l"
                stretched
                className="!h-[50px] !rounded-input"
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
