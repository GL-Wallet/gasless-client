import { useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { feeIsInTrx } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { track } from '@/shared/lib/analytics'
import { DURATION, EASE_EXIT, SPRING } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, shareURL } from '@/shared/lib/telegram'
import { Avatar, Button, Caption, Cell, IconButton, Section, SegmentedControl, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { Check, CircleCheck, Copy, QrCode, Share } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Trans, useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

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
      <img src={COIN[token]} alt="" className="size-20 rounded-full" />
      {token === 'USDT' && (
        <img
          src={COIN.TRX}
          alt=""
          className="absolute -bottom-0.5 -right-0.5 size-7 rounded-full ring-[3px] ring-[var(--ds-bg)]"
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
  const { copy, isCopied } = useCopyToClipboard()
  const { t } = useTranslation()
  const query = new URLSearchParams(useSearch())
  const [token, setToken] = useState<ReceiveToken>(query.get('token') === 'TRX' ? 'TRX' : 'USDT')
  const exchangeTips = query.get('tips') === 'exchange'
  const [qrOpen, setQrOpen] = useState(false)
  // The QR card grows in height (the one layout animation we allow: one small
  // card, 200 ms). Reduced motion: it appears at once.
  const reduceMotion = useReducedMotion()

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
    toast.success(t('receive.page.copied', 'Address copied'), { id: 'address-copied' })
  }

  const facts = [
    { key: 'network', label: t('receive.facts.network', 'Network'), value: t('receive.facts.networkValue', 'TRON (TRC-20)') },
    { key: 'arrival', label: t('receive.facts.arrival', 'Arrives in'), value: t('receive.facts.arrivalValue', 'About 1 minute') },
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
    <div className="flex w-full flex-col gap-5 [&>*]:shrink-0">
      <SegmentedControl className="!h-auto !flex-none !bg-ds-fill [&_button]:!min-h-11">
        {(['USDT', 'TRX'] as ReceiveToken[]).map(tk => (
          <SegmentedControl.Item
            key={tk}
            selected={token === tk}
            onClick={() => {
              if (tk !== token)
                hapticSelection()
              setToken(tk)
            }}
          >
            {tk}
          </SegmentedControl.Item>
        ))}
      </SegmentedControl>

      <header className="flex flex-col items-center gap-3 text-center">
        {isSetup && (
          <Subheadline level="1" Component="p" className="inline-flex items-center gap-1 text-ds-success">
            <CircleCheck className="size-4" aria-hidden />
            {t(`receive.setup.badge.${source}`)}
          </Subheadline>
        )}
        <TokenNetworkBadge token={token} />
        <Title level="2" weight="1" Component="h1" className="text-ds-text">
          {t('receive.page.titleToken', { defaultValue: 'Your {{token}} address', token })}
        </Title>
        <Subheadline level="1" Component="p" className="max-w-80 text-ds-text">
          <Trans
            i18nKey="receive.page.warning"
            defaults="Send only <b>{{token}}</b> on the <b>TRON network (TRC-20)</b>. Other tokens or networks will be lost."
            values={{ token }}
            components={{ b: <strong className="font-semibold" /> }}
          />
        </Subheadline>
      </header>

      <section aria-label={t('receive.page.addressLabel', 'Your TRON address')} className="overflow-hidden rounded-3xl bg-ds-surface p-4">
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
                className="mb-4 rounded-2xl bg-white p-3"
              >
                <QRCode value={wallet.address} size={176} aria-label={t('receive.page.qrLabel', 'QR code of your address')} />
              </m.div>
            </m.div>
          )}
        </AnimatePresence>
        <Subheadline level="1" Component="p" className="tabular select-all break-all px-2 text-center font-mono text-ds-text">
          {wallet.address}
        </Subheadline>
        <div className="mt-4 flex items-center gap-2">
          <Button
            mode="filled"
            size="l"
            stretched
            before={isCopied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
            onClick={handleCopy}
          >
            {t(isCopied ? 'receive.page.copied' : 'receive.page.copy')}
          </Button>
          <IconButton
            mode="bezeled"
            size="l"
            className="!size-[50px] shrink-0"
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

      <Section className="[&>div]:!rounded-2xl">
        {facts.map(f => (
          <Cell key={f.key} after={<span className="text-ds-text">{f.value}</span>}>
            <span className="text-ds-text-secondary">{f.label}</span>
          </Cell>
        ))}
      </Section>

      {exchangeTips && (
        <Section header={<Section.Header className="[&_*]:!normal-case">{t('receive.tips.title', 'Withdrawing from an exchange')}</Section.Header>}>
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
        </Section>
      )}

      <section className="flex flex-col gap-2">
        <Caption level="1" Component="h2" className="px-4 text-ds-text-secondary">{t('receive.notes.title', 'Important to know')}</Caption>
        <Subheadline level="1" Component="ul" className="flex list-disc flex-col gap-2.5 rounded-2xl bg-ds-surface py-3.5 pl-9 pr-4 text-ds-text marker:text-ds-text-secondary">
          {notes.map(note => <li key={note}>{note}</li>)}
        </Subheadline>
      </section>

      <NotificationsPromptCard />

      <div className="flex flex-col gap-2">
        <Button mode="bezeled" size="l" stretched before={<Share className="size-5" aria-hidden />} onClick={() => shareURL(wallet.address)}>
          {t('receive.page.share', 'Share address')}
        </Button>
        {isSetup && (
          <Button
            mode="plain"
            size="l"
            stretched
            onClick={() => {
              document.getElementById('root')?.scrollTo(0, 0)
              navigate(ROUTES.HOME)
            }}
          >
            {t('receive.page.toWallet')}
          </Button>
        )}
      </div>
    </div>
  )
}
