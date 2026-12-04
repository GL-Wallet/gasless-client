import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
/**
 * Wallet tab sections from the Telegram Wallet concept (spec 006,
 * docs/design/references/dribbble-tg-wallet): hero emblem with a scroll-linked
 * collapse, wallet-type chip, action tiles with Scan, Quick send, asset grid,
 * and the flagged Scheduled payments slot. Patterns only, our own look.
 */
import type { ReactNode } from 'react'
import type { QuickRecipient } from '../lib/quick-send'
import { useWallet, useWalletStore } from '@/entities/wallet'
import { isFlagOn } from '@/shared/config/flags'
import { exchangePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, hapticSelection, scanQrCode } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Illustration } from '@/shared/ui/illustration'
import { Skeleton } from '@/shared/ui/skeleton'
import { SegmentedControl } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp, CalendarClock, Plus, ScanLine } from 'lucide-react'
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { parseScan } from '../lib/scan'
import { coinTransitionName, formatToken, formatUsd, TOKENS, useUsdPrices } from '../model'
import { ReceiveHub } from './hubs/ReceiveHub'
import { SendHub } from './hubs/SendHub'
import { AddressAvatar } from './shared'

/* ---------- Hero ---------- */

/**
 * Emblem behind the balance. On scroll the emblem rises, shrinks and fades
 * while the balance only scales a little, so it stays readable. Transform and
 * opacity only; reduced motion keeps everything still.
 */
export function HomeHero({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLElement | null>(typeof document === 'undefined' ? null : document.getElementById('root'))
  const reduce = useReducedMotion()
  const { scrollY } = useScroll({ container: rootRef as React.RefObject<HTMLElement> })
  const emblemY = useTransform(scrollY, [0, 220], [0, -72])
  const emblemScale = useTransform(scrollY, [0, 220], [1, 0.82])
  const emblemOpacity = useTransform(scrollY, [0, 180], [1, 0])
  const balanceScale = useTransform(scrollY, [0, 180], [1, 0.94])

  return (
    <div className="relative isolate">
      <m.div
        aria-hidden
        className="absolute inset-x-0 -top-6 -z-10 mx-auto size-64 will-change-transform"
        style={reduce ? undefined : { y: emblemY, scale: emblemScale, opacity: emblemOpacity }}
      >
        <Illustration name="hero-emblem" className="size-full" />
      </m.div>
      <m.div style={reduce ? undefined : { scale: balanceScale }} className="origin-top">
        {children}
      </m.div>
    </div>
  )
}

/* ---------- Wallet-type chip ---------- */

type WalletKind = 'gasless' | 'tronlink' | 'walletconnect' | 'watch'

/** Kind of a stored wallet. Only Gasless wallets exist until proto/own-wallet adds `kind`. */
function kindOf(wallet: object): WalletKind {
  const kind = (wallet as { kind?: string }).kind
  return kind === 'tronlink' || kind === 'walletconnect' || kind === 'watch' ? kind : 'gasless'
}

/**
 * Segmented chip under the balance: one segment per wallet type the user has
 * (Gasless / TronLink …). Hidden while every wallet is a Gasless one.
 */
export function WalletTypeChip() {
  const { t } = useTranslation()
  const { addresses, activeIndex, setActiveWallet } = useWalletStore(s => ({ addresses: s.addresses, activeIndex: s.activeIndex, setActiveWallet: s.setActiveWallet }))
  const kinds = [...new Set(addresses.map(kindOf))]
  if (kinds.length < 2)
    return null
  const active = kindOf(addresses[activeIndex] ?? {})
  const label: Record<WalletKind, string> = {
    gasless: t('wallet.kind.gasless', 'Gasless'),
    tronlink: 'TronLink',
    walletconnect: 'WalletConnect',
    watch: t('wallet.kind.watch', 'Watch'),
  }
  return (
    <SegmentedControl className="mx-auto mb-4 !h-auto !w-auto !flex-none !bg-ds-fill">
      {kinds.map(kind => (
        <SegmentedControl.Item
          key={kind}
          selected={kind === active}
          onClick={() => {
            hapticSelection()
            const index = addresses.findIndex(w => kindOf(w) === kind)
            if (index >= 0)
              setActiveWallet(index)
          }}
        >
          {label[kind]}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl>
  )
}

/* ---------- Action tiles ---------- */

function Tile({ icon, label, onClick }: { icon: ReactNode, label: string, onClick: () => void }) {
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.95 }}
      transition={SPRING.press}
      onClick={onClick}
      className="flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl bg-tg-section px-1 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
    >
      <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link [&>svg]:size-5">
        {icon}
      </span>
      <span className="text-subhead font-medium text-ds-text">{label}</span>
    </m.button>
  )
}

/** Opens Telegram's QR scanner and routes what it finds. */
function useScan() {
  const { t } = useTranslation()
  return async () => {
    hapticImpact('light')
    let text: string | undefined
    try {
      text = await scanQrCode(t('home.scan.hint', 'Scan a TRON address or a payment QR'))
    }
    catch {
      toast.error(t('home.scan.unavailable', 'Scanning is not available here. Open the app in Telegram on your phone.'))
      return
    }
    if (!text)
      return
    const target = parseScan(text)
    if (target.kind === 'address') {
      navigateForward(`${ROUTES.WALLET_TRANSFER}?to=${target.address}`)
      return
    }
    hapticNotify('error')
    if (target.kind === 'payLink')
      toast(t('home.scan.payLinkSoon', 'Payment links open here soon. For now, send to the address in the request.'))
    else
      toast.error(t('home.scan.unknown', 'This QR code has no TRON address.'))
  }
}

/** Receive · Send · Exchange · Scan. Send and Receive open method hubs. */
export function ActionTiles() {
  const { t } = useTranslation()
  const [hub, setHub] = useState<'send' | 'receive' | null>(null)
  const scan = useScan()

  return (
    <div className="grid grid-cols-4 gap-2 pb-5">
      <Tile icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={() => setHub('receive')} />
      <Tile icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={() => setHub('send')} />
      <Tile icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(exchangePath())} />
      <Tile icon={<ScanLine />} label={t('wallet.button.scan', 'Scan')} onClick={scan} />
      <SendHub open={hub === 'send'} onOpenChange={o => setHub(o ? 'send' : null)} />
      <ReceiveHub open={hub === 'receive'} onOpenChange={o => setHub(o ? 'receive' : null)} />
    </div>
  )
}

/* ---------- Quick send ---------- */

function SectionTitle({ children, action }: { children: ReactNode, action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 pb-2">
      <h2 className="text-footnote text-ds-text-secondary">{children}</h2>
      {action}
    </div>
  )
}

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`

/**
 * "+" then recent recipients. One tap opens Send with the recipient filled in;
 * "+" opens the Send hub. The data comes from useQuickSendRecipients (history
 * today, the address book once ui/send lands).
 */
export function QuickSend({ recipients, isLoading }: { recipients: QuickRecipient[], isLoading: boolean }) {
  const { t } = useTranslation()
  const [hubOpen, setHubOpen] = useState(false)

  return (
    <section aria-labelledby="quick-send-title" className="pb-5">
      <SectionTitle>
        <span id="quick-send-title">{t('home.quickSend.title', 'Quick send')}</span>
      </SectionTitle>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        <m.button
          type="button"
          whileTap={{ scale: 0.95 }}
          transition={SPRING.press}
          aria-label={t('home.quickSend.new', 'Send to someone new')}
          onClick={() => {
            hapticImpact('light')
            setHubOpen(true)
          }}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-tg-section text-ds-link outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
        >
          <Plus className="size-6" aria-hidden />
        </m.button>
        {isLoading && [0, 1].map(i => <Skeleton key={i} className="h-14 w-36 shrink-0 rounded-2xl" />)}
        {!isLoading && recipients.length === 0 && (
          <p className="flex h-14 items-center px-2 text-footnote text-ds-text-secondary">
            {t('home.quickSend.empty', 'People you send to show up here.')}
          </p>
        )}
        {!isLoading && recipients.map(r => (
          <m.button
            key={r.address}
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING.press}
            aria-label={t('hub.send.toRecent', { defaultValue: 'Send to {{address}}', address: r.name ?? r.address })}
            onClick={() => {
              hapticImpact('light')
              navigateForward(`${ROUTES.WALLET_TRANSFER}?to=${r.address}`)
            }}
            className="flex h-14 shrink-0 items-center gap-2.5 rounded-2xl bg-tg-section pl-2.5 pr-4 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
          >
            <AddressAvatar address={r.address} size={40} />
            <span className="max-w-32 truncate text-[15px] font-medium text-ds-text">{r.name ?? <span className="tabular">{short(r.address)}</span>}</span>
          </m.button>
        ))}
      </div>
      <SendHub open={hubOpen} onOpenChange={setHubOpen} />
    </section>
  )
}

/* ---------- Assets ---------- */

/** Token brand colours for the card edge (brand marks, so not theme tokens). */
const EDGE: Record<AVAILABLE_TOKENS, string> = { USDT: '#26A17B', TRX: '#EB0029' }

/** Two cards side by side, a token-colour edge on each; tap opens the asset. */
export function AssetGrid({ loading }: { loading: boolean }) {
  const wallet = useWallet()
  const prices = useUsdPrices()
  const { t, i18n } = useTranslation()

  return (
    <section aria-labelledby="assets-title" className="pb-5">
      <SectionTitle>
        <span id="assets-title">{t('home.assets.title', 'Assets')}</span>
      </SectionTitle>
      <ul className="grid grid-cols-2 gap-2">
        {(Object.keys(TOKENS) as AVAILABLE_TOKENS[]).map((token) => {
          const balance = wallet.balances[token]
          const price = prices[token]
          const amount = formatToken(balance, token, i18n.language)
          const usd = price !== undefined ? formatUsd(balance * price, i18n.language) : undefined
          return (
            <li key={token}>
              <m.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={SPRING.press}
                aria-label={loading ? TOKENS[token].name : [TOKENS[token].name, usd, amount].filter(Boolean).join(', ')}
                onClick={() => {
                  hapticImpact('light')
                  navigateForward(`${ROUTES.TRANSACTIONS}/${token}`)
                }}
                className="flex w-full flex-col items-start gap-3 overflow-hidden rounded-2xl bg-tg-section p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
                style={{ boxShadow: `inset -4px 0 0 ${EDGE[token]}` }}
              >
                <span className="flex items-center gap-2">
                  <img src={TOKENS[token].icon} alt="" className="size-8 rounded-full" style={coinTransitionName(token)} />
                  <span className="text-[15px] font-medium text-ds-text">{token}</span>
                </span>
                <span className="flex w-full flex-col gap-0.5">
                  {loading
                    ? <Skeleton className="h-6 w-20" />
                    : <span className="tabular truncate text-title3 font-bold text-ds-text"><HiddenAmount>{usd ?? amount}</HiddenAmount></span>}
                  {loading
                    ? <Skeleton className="h-4 w-16" />
                    : <span className="tabular truncate text-footnote text-ds-text-secondary"><HiddenAmount>{usd ? amount : TOKENS[token].name}</HiddenAmount></span>}
                </span>
              </m.button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------- Scheduled payments (flagged) ---------- */

/**
 * Reserved slot for payment reminders (non-custodial: the bot reminds, the user
 * signs). Hidden unless the scheduledPayments flag is on; needs its own spec.
 */
export function ScheduledPayments() {
  const { t } = useTranslation()
  if (!isFlagOn('scheduledPayments'))
    return null
  return (
    <section aria-labelledby="scheduled-title" className="pb-5">
      <SectionTitle>
        <span id="scheduled-title">{t('home.scheduled.title', 'Scheduled payments')}</span>
      </SectionTitle>
      <div className="flex items-center gap-3 rounded-2xl bg-tg-section p-4 opacity-60" aria-disabled>
        <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link">
          <CalendarClock className="size-5" />
        </span>
        <span className="flex flex-1 flex-col">
          <span className="text-[15px] font-medium text-ds-text">{t('home.scheduled.add', 'Set a payment reminder')}</span>
          <span className="text-footnote text-ds-text-secondary">{t('home.scheduled.hint', 'We remind you on the day; you confirm the payment.')}</span>
        </span>
        <span className="rounded-full bg-ds-fill px-2.5 py-1 text-caption text-ds-text-secondary">{t('hub.soon', 'Soon')}</span>
      </div>
    </section>
  )
}
