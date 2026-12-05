import type { ReactNode } from 'react'
import type { Wallet } from '@/entities/wallet'
import { Cell, Navigation, Section, Selectable, Subheadline, Tappable } from '@telegram-apps/telegram-ui'
import { ChevronDown, Link2, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useWalletStore } from '@/entities/wallet'
import { ConnectWalletSheet } from '@/features/wallet-connect/ui/ConnectWalletSheet'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { rememberSheet, takeSheetToReopen } from '@/shared/lib/nav-stack'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { useLongPress } from '../model/useLongPress'
import { useRemoveWallet } from '../model/useRemoveWallet'
import { shortAddress, walletId } from '../model/walletId'
import { RemoveWalletModal } from './RemoveWalletModal'
import { WalletActionsModal } from './WalletActionsModal'
import { WalletIdentity } from './WalletIdentity'

const WALLETS_SHEET = 'wallets'

function usd(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}

/**
 * One wallet (spec 015): logo or initial, name, short address, $ balance and
 * a check on the active one. Tap selects; press and hold (or right click)
 * opens Rename / Remove.
 */
function WalletRow({ wallet, active, onSelect, onActions }: { wallet: Wallet, active: boolean, onSelect: () => void, onActions: () => void }) {
  const { t, i18n } = useTranslation()
  const press = useLongPress(() => {
    hapticImpact('medium')
    onActions()
  })
  const { consumeLongPress, ...handlers } = press
  return (
    <Cell
      Component="button"
      type="button"
      // 16 px sides on every platform: the name, balance and check fit at 360 px.
      className="w-full select-none !px-4 text-left [-webkit-touch-callout:none]"
      aria-current={active ? 'true' : undefined}
      before={<WalletIdentity wallet={wallet} />}
      subtitle={<span className="tabular text-ds-text-secondary">{shortAddress(wallet.address)}</span>}
      after={(
        <span className="flex items-center gap-1.5">
          <Subheadline level="1" weight="2" className="tabular text-ds-text"><HiddenAmount>{usd(wallet.balances.USDT, i18n.language)}</HiddenAmount></Subheadline>
          {/* TGUI's radio check, drawn only: the row itself is the button. */}
          <span aria-hidden className="pointer-events-none flex size-6 items-center justify-center">
            <Selectable name="active-wallet" checked={active} readOnly tabIndex={-1} />
          </span>
        </span>
      )}
      {...handlers}
      onClick={() => {
        if (!consumeLongPress())
          onSelect()
      }}
      data-testid="wallet-row"
    >
      <span className="block truncate">{wallet.name}</span>
      {active && <span className="sr-only">{t('ownWallet.switcher.current', ', current wallet')}</span>}
    </Cell>
  )
}

function AddIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex size-10 items-center justify-center">
      <span className="walt-tile walt-tile--round">{children}</span>
    </span>
  )
}

export interface WalletSwitcherSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Called with the chosen wallet's id (`kind:address`) when it is not the
   * active one. Default: make it the active wallet in the store.
   */
  onSelect?: (id: string) => void
}

/**
 * The "Wallets" sheet (spec 015, owner design):
 * - every wallet as a TGUI Cell; tap switches and closes, press and hold
 *   renames or removes (with confirmation and Undo);
 * - "Add or import wallet" (Telegram) and "Connect a wallet".
 */
export function WalletSwitcherSheet({ open, onOpenChange, onSelect }: WalletSwitcherSheetProps) {
  const { t } = useTranslation()
  const addresses = useWalletStore(s => s.addresses)
  const activeIndex = useWalletStore(s => s.activeIndex)
  const [connectOpen, setConnectOpen] = useState(false)
  const [actionsFor, setActionsFor] = useState<Wallet>()
  const [toRemove, setToRemove] = useState<Wallet>()
  const removeWallet = useRemoveWallet()
  const telegram = isTelegramRuntime()

  // Other wallets show their last known balance (from when they were active).
  // No background refresh here: fetchBalances answers 0 on a network error,
  // which would show a false $0.00 for a wallet that holds money.
  const select = (index: number) => {
    const wallet = addresses[index]
    if (wallet && index !== activeIndex) {
      hapticSelection()
      if (onSelect)
        onSelect(walletId(wallet))
      else
        useWalletStore.getState().setActiveWallet(index)
      track('wallet_switched', { wallet_type: wallet.kind, count: addresses.length })
    }
    onOpenChange(false)
  }

  const confirmRemove = async (wallet: Wallet) => {
    setToRemove(undefined)
    setActionsFor(undefined)
    const last = useWalletStore.getState().addresses.length === 1
    await removeWallet(wallet)
    if (last) {
      // Nothing left: the setup screen. Undo is still offered there.
      onOpenChange(false)
      navigate(ROUTES.HOME)
    }
  }

  return (
    <FloatingSheet
      className="ds-aa !bg-ds-bg"
      open={open}
      onOpenChange={onOpenChange}
      title={t('wallet.manager.title', 'Wallets')}
    >
      <div className="flex max-h-[80vh] flex-col gap-5 overflow-y-auto px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1 [&>section]:!m-0" data-testid="wallet-switcher">
        <Section
          footer={addresses.length > 0 && (
            <Section.Footer>
              <span className="text-ds-text-secondary">{t('ownWallet.switcher.holdHint', 'Press and hold a wallet to rename or remove it.')}</span>
            </Section.Footer>
          )}
        >
          {addresses.map((wallet, index) => (
            <WalletRow
              key={walletId(wallet)}
              wallet={wallet}
              active={index === activeIndex}
              onSelect={() => select(index)}
              onActions={() => setActionsFor(wallet)}
            />
          ))}
        </Section>

        <Section>
          {[
            telegram && (
              <Cell
                key="add"
                Component="button"
                type="button"
                className="w-full text-left"
                before={<AddIcon><Plus /></AddIcon>}
                after={<Navigation />}
                onClick={() => {
                  onOpenChange(false)
                  // Back from the setup page opens this sheet again (U13).
                  rememberSheet(WALLETS_SHEET)
                  navigateForward(ROUTES.WALLET_SETUP)
                }}
                data-testid="wallet-add-create"
              >
                {t('ownWallet.switcher.addOrImport', 'Add or import wallet')}
              </Cell>
            ),
            <Cell
              key="connect"
              Component="button"
              type="button"
              className="w-full text-left"
              before={<AddIcon><Link2 /></AddIcon>}
              after={<Navigation />}
              onClick={() => {
                hapticImpact('light')
                setConnectOpen(true)
              }}
              data-testid="wallet-add-connect"
            >
              {t('ownWallet.switcher.connectWallet', 'Connect a wallet')}
            </Cell>,
          ].filter(Boolean)}
        </Section>
      </div>
      {/* Nested sheets live inside the parent so vaul stacks them. */}
      <ConnectWalletSheet
        open={connectOpen}
        onOpenChange={setConnectOpen}
        entry="switcher"
        nested
        onConnected={() => onOpenChange(false)}
      />
      <WalletActionsModal
        wallet={actionsFor}
        onClose={() => setActionsFor(undefined)}
        onRemove={setToRemove}
      />
      <RemoveWalletModal
        wallet={toRemove}
        onClose={() => setToRemove(undefined)}
        onConfirm={wallet => void confirmRemove(wallet)}
      />
    </FloatingSheet>
  )
}

/** The wallet app's logo at 20 pt (WalletIdentity is 40: scaled, so the mark stays crisp). */
function LogoBadge({ wallet }: { wallet: Wallet }) {
  return (
    <span aria-hidden className="relative size-5 shrink-0 overflow-hidden rounded-full">
      <span className="absolute left-0 top-0 origin-top-left scale-50">
        <WalletIdentity wallet={wallet} />
      </span>
    </span>
  )
}

export interface WalletLabelPickerProps {
  wallets: Wallet[]
  /** The active wallet's id, `kind:address` (see `walletId`). */
  activeId: string
  /** Called with the chosen wallet's id; the caller makes it active. */
  onSelect: (id: string) => void
  /** Shown instead when there is only one wallet (unless `always`). */
  children?: ReactNode
  /** The picker even with one wallet (Home, owner 2026-12-04: the name is always tappable). */
  always?: boolean
  className?: string
}

/**
 * The label above the balance (spec 015, owner design). With one wallet it is
 * not a picker: `children` (e.g. "Total balance") shows as is. With two or
 * more, the label is the active wallet's name and a chevron, in the same
 * hint-colour Subheadline, with a 44 pt hit area; tap opens "Wallets".
 */
export function WalletLabelPicker({ wallets, activeId, onSelect, children, always = false, className }: WalletLabelPickerProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // Back from a page this sheet opened: the sheet comes back.
  useEffect(() => {
    if (takeSheetToReopen(WALLETS_SHEET))
      setOpen(true)
  }, [])
  const active = wallets.find(w => walletId(w) === activeId) ?? wallets[0]
  const connected = !!active && active.kind !== 'mnemonic'
  if (!active)
    return <>{children ?? null}</>
  if (wallets.length < 2 && !always) {
    // One connected wallet: its name with the app's logo in a thin-glass pill (no picker).
    if (connected) {
      return (
        <span className={cn('glass--thin inline-flex h-7 max-w-full items-center gap-1.5 rounded-pill pl-1 pr-2.5', className)} data-testid="wallet-kind-badge">
          <LogoBadge wallet={active} />
          <span className="max-w-56 truncate">{active.name}</span>
        </span>
      )
    }
    return <>{children ?? null}</>
  }
  return (
    <>
      <Tappable
        Component="button"
        type="button"
        onClick={() => {
          hapticImpact('light')
          setOpen(true)
        }}
        aria-haspopup="dialog"
        aria-label={t('ownWallet.switcher.triggerA11y', { name: active.name, defaultValue: '{{name}}. Switch wallet' })}
        className={cn(
          // 44 pt tall, no pill: the text sits where "Total balance" was.
          // The hit area grows upward, not into the balance (owner: misclicks on the number).
          '-mb-3 -mt-4 inline-flex min-h-11 max-w-full items-center gap-1 rounded-tile px-2 text-subhead text-ds-text-secondary outline-none transition-opacity active:opacity-60 focus-visible:ring-2 focus-visible:ring-ds-accent motion-reduce:transition-none',
          className,
        )}
        data-testid="wallet-label-picker"
      >
        {/* A connected wallet: the app's logo before its name, on a thin-glass pill. */}
        {connected
          ? (
              <span className="glass--thin inline-flex h-7 max-w-full items-center gap-1.5 rounded-pill pl-1 pr-2" data-testid="wallet-kind-badge">
                <LogoBadge wallet={active} />
                <span className="max-w-56 truncate">{active.name}</span>
                <ChevronDown className="size-4 shrink-0" aria-hidden />
              </span>
            )
          : <span className="max-w-56 truncate">{active.name}</span>}
        {!connected && <ChevronDown className="size-4 shrink-0" aria-hidden />}
      </Tappable>
      <WalletSwitcherSheet open={open} onOpenChange={setOpen} onSelect={onSelect} />
    </>
  )
}

/**
 * WalletLabelPicker bound to the wallet store (Home's balance label): always the
 * active wallet's name with a chevron, opening the Wallets sheet, even with one
 * wallet. WalletManagerDrawer is the old name for it.
 */
export function WalletSwitcher({ className, children }: { className?: string, children?: ReactNode }) {
  const addresses = useWalletStore(s => s.addresses)
  const active = useWalletStore(s => s.addresses[s.activeIndex])
  return (
    <WalletLabelPicker
      wallets={addresses}
      activeId={active ? walletId(active) : ''}
      onSelect={(id) => {
        const index = useWalletStore.getState().addresses.findIndex(w => walletId(w) === id)
        if (index >= 0)
          useWalletStore.getState().setActiveWallet(index)
      }}
      always
      className={className}
    >
      {children}
    </WalletLabelPicker>
  )
}
