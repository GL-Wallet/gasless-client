import type { Wallet } from '@/entities/wallet'
import type { ReactNode } from 'react'
import { isExternalWallet, useWalletStore } from '@/entities/wallet'
import { WALLET_NAME_MAX } from '@/entities/wallet/constants'
import { track } from '@/shared/lib/analytics'
import { hapticImpact } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Button, Cell, Input, Section } from '@telegram-apps/telegram-ui'
import { Link2Off, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { walletId } from '../model/walletId'

function ActionIcon({ danger, children }: { danger?: boolean, children: ReactNode }) {
  return (
    <span aria-hidden className={danger ? 'flex size-7 items-center justify-center text-ds-danger [&_svg]:size-5' : 'flex size-7 items-center justify-center text-ds-link [&_svg]:size-5'}>
      {children}
    </span>
  )
}

/**
 * What a press and hold on a wallet opens (spec 015): Rename and Remove (for
 * a connected wallet: Disconnect). Rename edits the name in place with a TGUI
 * Input; Remove hands over to the confirm modal.
 */
export function WalletActionsModal({ wallet, onClose, onRemove, renameOnly = false, nested = true }: {
  wallet: Wallet | undefined
  onClose: () => void
  onRemove?: (wallet: Wallet) => void
  /** Open straight on the name field (a wallet's own page has its own Remove card). */
  renameOnly?: boolean
  nested?: boolean
}) {
  const { t } = useTranslation()
  const renameWallet = useWalletStore(s => s.renameWallet)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState('')
  const external = isExternalWallet(wallet)

  // A new wallet (or closing) starts from the menu again.
  useEffect(() => {
    setRenaming(renameOnly)
    setDraft(wallet?.name ?? '')
  }, [wallet, renameOnly])

  const save = () => {
    if (!wallet)
      return
    const next = draft.trim()
    if (next && next !== wallet.name) {
      const index = useWalletStore.getState().addresses.findIndex(w => walletId(w) === walletId(wallet))
      if (index >= 0) {
        renameWallet(index, next)
        track('wallet_renamed', { wallet_type: wallet.kind })
      }
    }
    onClose()
  }

  return (
    <FloatingSheet
      className="ds-aa !bg-ds-bg"
      nested={nested}
      open={!!wallet}
      onOpenChange={open => !open && onClose()}
      title={renaming ? t('ownWallet.switcher.renameTitle', 'Rename wallet') : (wallet?.name ?? '')}
    >
      <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1 [&>section]:!m-0" data-testid="wallet-actions">
        {renaming
          ? (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  save()
                }}
              >
                <Section>
                  <Input
                    header={t('ownWallet.switcher.nameLabel', 'Wallet name')}
                    value={draft}
                    maxLength={WALLET_NAME_MAX}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    onChange={e => setDraft(e.target.value)}
                    data-testid="wallet-name-input"
                  />
                </Section>
                <Button type="submit" mode="filled" size="l" stretched disabled={!draft.trim()} data-testid="wallet-rename-save">
                  {t('ownWallet.switcher.save', 'Save')}
                </Button>
              </form>
            )
          : (
              <Section>
                <Cell
                  Component="button"
                  type="button"
                  className="w-full text-left"
                  before={<ActionIcon><Pencil /></ActionIcon>}
                  onClick={() => {
                    hapticImpact('light')
                    setRenaming(true)
                  }}
                  data-testid="wallet-action-rename"
                >
                  {t('ownWallet.switcher.rename', 'Rename')}
                </Cell>
                <Cell
                  Component="button"
                  type="button"
                  className="w-full text-left [&_*]:!text-ds-danger"
                  before={<ActionIcon danger>{external ? <Link2Off /> : <Trash2 />}</ActionIcon>}
                  onClick={() => wallet && onRemove?.(wallet)}
                  data-testid="wallet-action-remove"
                >
                  {external
                    ? t('ownWallet.disconnect.confirmButton', 'Disconnect')
                    : t('ownWallet.switcher.remove', 'Remove')}
                </Cell>
              </Section>
            )}
      </div>
    </FloatingSheet>
  )
}
