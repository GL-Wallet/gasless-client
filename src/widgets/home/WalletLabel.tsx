import { useWalletStore } from '@/entities/wallet'
import { hapticSelection } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { truncateString } from '@/shared/utils/truncateString'
import { Cell, Modal, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { Check, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'

/**
 * The label above the Home balance (owner decision). One wallet: "Total Balance".
 * Two or more: the active wallet's name with a chevron; a tap opens the Wallets sheet.
 *
 * Interim: ui/own-wallet ships `WalletLabelPicker` {wallets, activeId, onSelect} and
 * replaces the sheet below (same slot, `WalletHome`'s `balanceLabel`). Until then this
 * minimal sheet keeps wallet switching on Home after the old pill was removed.
 */
export function WalletLabel() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { wallets, activeIndex, setActiveWallet } = useWalletStore(useShallow(s => ({
    wallets: s.addresses,
    activeIndex: s.activeIndex,
    setActiveWallet: s.setActiveWallet,
  })))

  if (wallets.length < 2)
    return <Subheadline className="text-ds-text">{t('wallet.balance.totalTitle', 'Total Balance')}</Subheadline>

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          hapticSelection()
          setOpen(true)
        }}
        className="-my-3 flex min-h-11 items-center gap-1 rounded-full px-2 text-ds-text outline-none focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-60"
      >
        <Subheadline>{wallets[activeIndex]?.name}</Subheadline>
        <ChevronDown className="size-4 text-ds-text-secondary" aria-hidden />
      </button>
      <Modal className="!bg-ds-bg" open={open} onOpenChange={setOpen} header={<ModalHeader>{t('wallet.switcher.title', 'Wallets')}</ModalHeader>}>
        <div className="px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0">
          <Section>
            {wallets.map((w, i) => (
              <Cell
                key={w.address}
                Component="button"
                type="button"
                className="w-full text-left"
                subtitle={<span className="tabular text-ds-text-secondary">{truncateString(w.address, 6)}</span>}
                after={i === activeIndex ? <Check className="size-5 text-ds-link" aria-label={t('wallet.switcher.active', 'Active')} /> : undefined}
                onClick={() => {
                  hapticSelection()
                  setActiveWallet(i)
                  setOpen(false)
                }}
              >
                {w.name}
              </Cell>
            ))}
          </Section>
        </div>
      </Modal>
    </>
  )
}
