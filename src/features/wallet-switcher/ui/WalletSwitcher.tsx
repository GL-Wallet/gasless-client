import type { Wallet } from '@/entities/wallet'
import type { ReactNode } from 'react'
import { useWalletStore } from '@/entities/wallet'
import { ConnectWalletSheet } from '@/features/wallet-connect/ui/ConnectWalletSheet'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { ModalHeader, SHEET_OVERLAY } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { Cell, Modal, Navigation, Section, Selectable, Subheadline } from '@telegram-apps/telegram-ui'
import { ChevronDown, Import, Link2, Plus } from 'lucide-react'
import { forwardRef, lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useRemoveWallet } from '../model/useRemoveWallet'
import { RemoveWalletModal } from './RemoveWalletModal'
import { WalletAvatar } from './WalletAvatar'
import { WalletKindTag } from './WalletKindTag'

// Drag-to-reorder pulls in motion's drag features: load them only in edit mode.
const EditWalletList = lazy(() => import('./EditWalletList'))

function usd(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}

/**
 * The pill above the balance on the Wallet tab (spec 015): avatar, name and a
 * chevron. 44 px tall. Opens the switcher sheet.
 */
export const WalletSwitcherTrigger = forwardRef<HTMLButtonElement, { onClick: () => void, className?: string }>(
  ({ onClick, className }, ref) => {
    const { t } = useTranslation()
    const wallet = useWalletStore(s => s.addresses[s.activeIndex])
    if (!wallet)
      return null
    return (
      <button
        ref={ref}
        type="button"
        onClick={() => {
          hapticImpact('light')
          onClick()
        }}
        aria-haspopup="dialog"
        aria-label={t('ownWallet.switcher.triggerA11y', { name: wallet.name, defaultValue: '{{name}}. Switch wallet' })}
        className={cn(
          'inline-flex h-11 max-w-full items-center gap-2 rounded-full bg-ds-fill-strong pl-1.5 pr-3 text-subhead font-semibold text-ds-text outline-none transition-transform duration-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ds-accent motion-reduce:transition-none motion-reduce:active:scale-100',
          className,
        )}
        data-testid="wallet-switcher-trigger"
      >
        <WalletAvatar wallet={wallet} size={24} />
        <span className="max-w-44 truncate">{wallet.name}</span>
        <ChevronDown className="size-4 shrink-0 text-ds-text-secondary" aria-hidden />
      </button>
    )
  },
)
WalletSwitcherTrigger.displayName = 'WalletSwitcherTrigger'

/** One wallet in the switcher: avatar, name, short address and tag, USD balance, check. */
function WalletRow({ wallet, active, onSelect }: { wallet: Wallet, active: boolean, onSelect: () => void }) {
  const { t, i18n } = useTranslation()
  return (
    <Cell
      Component="button"
      type="button"
      // 16 px sides on every platform: the name, balance and check fit at 360 px.
      className="w-full !px-4 text-left"
      // A long name wraps instead of being cut (360 px with a five-digit balance).
      multiline
      aria-current={active ? 'true' : undefined}
      before={<WalletAvatar wallet={wallet} />}
      // Two lines like a Telegram account row: the name, then where the keys
      // live and the address ("TronLink · TNa4…HgJt").
      // Where the keys live (Gasless / TronLink / Trust Wallet). The name and
      // the avatar colour tell wallets apart; the address is in Receive.
      subtitle={<WalletKindTag wallet={wallet} />}
      after={(
        <span className="flex items-center gap-1.5">
          <Subheadline level="2" weight="2" className="tabular text-ds-text"><HiddenAmount>{usd(wallet.balances.USDT, i18n.language)}</HiddenAmount></Subheadline>
          {/* TGUI's radio check, drawn only: the row itself is the button. */}
          <span aria-hidden className="pointer-events-none flex size-6 items-center justify-center">
            <Selectable name="active-wallet" checked={active} readOnly tabIndex={-1} />
          </span>
        </span>
      )}
      onClick={onSelect}
      data-testid="wallet-row"
    >
      <span className="block break-words">{wallet.name}</span>
      {active && <span className="sr-only">{t('ownWallet.switcher.current', ', current wallet')}</span>}
    </Cell>
  )
}

function AddIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link [&_svg]:size-5">
      {children}
    </span>
  )
}

function HeaderTextButton({ onClick, children, testId }: { onClick: () => void, children: ReactNode, testId: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-mr-2 min-h-11 rounded-lg px-2 text-body font-semibold text-ds-link outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      data-testid={testId}
    >
      {children}
    </button>
  )
}

export interface WalletSwitcherSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * The wallet switcher (spec 015), Telegram account-switcher density:
 * - every wallet: identicon, name, short address, where its keys live, USD
 *   balance (USDT; follows Hide balance), a check on the active one;
 * - Edit: rename in place, drag to reorder, remove with confirmation and Undo;
 * - Add: create, import with a recovery phrase (Telegram only), connect.
 */
export function WalletSwitcherSheet({ open, onOpenChange }: WalletSwitcherSheetProps) {
  const { t } = useTranslation()
  const addresses = useWalletStore(s => s.addresses)
  const activeIndex = useWalletStore(s => s.activeIndex)
  const setActiveWallet = useWalletStore(s => s.setActiveWallet)
  const [editing, setEditing] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const [toRemove, setToRemove] = useState<Wallet>()
  const removeWallet = useRemoveWallet()
  const telegram = isTelegramRuntime()

  // Leaving the sheet ends edit mode.
  useEffect(() => {
    if (!open)
      setEditing(false)
  }, [open])

  // Other wallets show their last known balance (from when they were active).
  // No background refresh here: fetchBalances answers 0 on a network error,
  // which would show a false $0.00 for a wallet that holds money.
  const select = (index: number) => {
    if (index !== activeIndex) {
      hapticSelection()
      setActiveWallet(index)
      track('wallet_switched', { wallet_type: addresses[index]?.kind, count: addresses.length })
    }
    onOpenChange(false)
  }

  const go = (path: string) => {
    onOpenChange(false)
    navigateForward(path)
  }

  const confirmRemove = async (wallet: Wallet) => {
    setToRemove(undefined)
    const last = useWalletStore.getState().addresses.length === 1
    await removeWallet(wallet)
    if (last) {
      // Nothing left: the setup screen. Undo is still offered there.
      onOpenChange(false)
      navigate(ROUTES.HOME)
    }
  }

  return (
    <>
      <Modal
        className="ds-aa !bg-ds-bg"
        overlayComponent={SHEET_OVERLAY}
        open={open}
        onOpenChange={onOpenChange}
        header={(
          <ModalHeader
            titleOnAndroid
            close
            after={addresses.length > 0 && (
              editing
                ? <HeaderTextButton testId="wallet-edit-done" onClick={() => setEditing(false)}>{t('ownWallet.switcher.done', 'Done')}</HeaderTextButton>
                : <HeaderTextButton testId="wallet-edit" onClick={() => setEditing(true)}>{t('ownWallet.switcher.edit', 'Edit')}</HeaderTextButton>
            )}
          >
            {t('wallet.manager.title')}
          </ModalHeader>
        )}
      >
        <div className="flex max-h-[80vh] flex-col gap-5 overflow-y-auto px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2 [&>section]:!m-0" data-testid="wallet-switcher">
          {editing
            ? (
                <div className="flex flex-col gap-2">
                  <Suspense fallback={<Skeleton className="h-16 w-full rounded-xl" />}>
                    <EditWalletList onRemove={setToRemove} />
                  </Suspense>
                  <Subheadline level="2" Component="p" className="px-4 text-ds-text-secondary">
                    {t('ownWallet.switcher.editHint', 'Drag to reorder, tap a name to rename. Removing a wallet takes it off this list only: an in-app wallet comes back only with its recovery phrase.')}
                  </Subheadline>
                </div>
              )
            : (
                <Section>
                  {addresses.map((wallet, index) => (
                    <WalletRow
                      key={`${wallet.kind}:${wallet.address}`}
                      wallet={wallet}
                      active={index === activeIndex}
                      onSelect={() => select(index)}
                    />
                  ))}
                </Section>
              )}

          {!editing && (
            <Section header={<Section.Header className="[&_*]:!normal-case">{t('ownWallet.switcher.addHeader', 'Add a wallet')}</Section.Header>}>
              {[
                telegram && (
                  <Cell
                    key="create"
                    Component="button"
                    type="button"
                    className="w-full text-left"
                    multiline
                    before={<AddIcon><Plus /></AddIcon>}
                    subtitle={<span className="text-ds-text-secondary">{t('ownWallet.switcher.createFacts', 'A new wallet with its own recovery phrase')}</span>}
                    after={<Navigation />}
                    onClick={() => go(ROUTES.WALLET_CUSTOMIZATION)}
                    data-testid="wallet-add-create"
                  >
                    {t('ownWallet.switcher.create', 'Create new wallet')}
                  </Cell>
                ),
                telegram && (
                  <Cell
                    key="import"
                    Component="button"
                    type="button"
                    className="w-full text-left"
                    multiline
                    before={<AddIcon><Import /></AddIcon>}
                    subtitle={<span className="text-ds-text-secondary">{t('ownWallet.switcher.importFacts', '12 or 24 words from another wallet')}</span>}
                    after={<Navigation />}
                    onClick={() => go(ROUTES.WALLET_IMPORT)}
                    data-testid="wallet-add-import"
                  >
                    {t('ownWallet.switcher.import', 'Import with recovery phrase')}
                  </Cell>
                ),
                <Cell
                  key="connect"
                  Component="button"
                  type="button"
                  className="w-full text-left"
                  multiline
                  before={<AddIcon><Link2 /></AddIcon>}
                  subtitle={<span className="text-ds-text-secondary">{t('ownWallet.switcher.connectFacts', 'TronLink, Trust Wallet and others · keys stay there')}</span>}
                  after={<Navigation />}
                  onClick={() => {
                    hapticImpact('light')
                    setConnectOpen(true)
                  }}
                  data-testid="wallet-add-connect"
                >
                  {t('ownWallet.switcher.connect.title', 'Connect wallet')}
                </Cell>,
              ].filter(Boolean)}
            </Section>
          )}
        </div>
        {/* Nested sheets live inside the parent so vaul stacks them. */}
        <ConnectWalletSheet
          open={connectOpen}
          onOpenChange={setConnectOpen}
          entry="switcher"
          nested
          onConnected={() => onOpenChange(false)}
        />
        <RemoveWalletModal
          wallet={toRemove}
          onClose={() => setToRemove(undefined)}
          onConfirm={wallet => void confirmRemove(wallet)}
        />
      </Modal>
    </>
  )
}

/**
 * Trigger plus sheet, ready for a page header (spec 015). The Wallet tab and
 * the send form use this; WalletManagerDrawer is the old name for it.
 */
export function WalletSwitcher({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <WalletSwitcherTrigger className={className} onClick={() => setOpen(true)} />
      <WalletSwitcherSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
