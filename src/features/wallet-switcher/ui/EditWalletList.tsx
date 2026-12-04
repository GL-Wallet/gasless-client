import type { Wallet } from '@/entities/wallet'
import type { DragControls } from 'motion/react'
import type { KeyboardEvent } from 'react'
import { isExternalWallet, useWalletStore } from '@/entities/wallet'
import { WALLET_NAME_MAX } from '@/entities/wallet/constants'
import { track } from '@/shared/lib/analytics'
import { SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { GripVertical, Minus } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WalletAvatar } from './WalletAvatar'

const keyOf = (w: Pick<Wallet, 'kind' | 'address'>) => `${w.kind}:${w.address}`

function short(address: string) {
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}

/**
 * Edit mode of the wallet switcher (spec 015), loaded on demand: drag the
 * handle to reorder (arrow keys on the handle do the same), edit the name in
 * place, the red minus asks to remove. Never removes anything by itself.
 */
export default function EditWalletList({ onRemove }: { onRemove: (wallet: Wallet) => void }) {
  const addresses = useWalletStore(s => s.addresses)
  const moveWallet = useWalletStore(s => s.moveWallet)
  const [order, setOrder] = useState(() => addresses.map(keyOf))

  // The store changed (rename, remove, undo): follow it.
  useEffect(() => {
    setOrder(addresses.map(keyOf))
  }, [addresses])

  const byKey = new Map(addresses.map(w => [keyOf(w), w]))

  const commit = (key: string) => {
    const from = addresses.findIndex(w => keyOf(w) === key)
    const to = order.indexOf(key)
    if (from >= 0 && to >= 0 && from !== to) {
      moveWallet(from, to)
      track('wallet_reordered', { count: addresses.length })
    }
  }

  const moveBy = (key: string, delta: number) => {
    const from = addresses.findIndex(w => keyOf(w) === key)
    const to = from + delta
    if (from < 0 || to < 0 || to >= addresses.length)
      return
    hapticSelection()
    moveWallet(from, to)
    track('wallet_reordered', { count: addresses.length })
  }

  return (
    // data-vaul-no-drag: a drag in here reorders; it must not pull the sheet down.
    <Reorder.Group
      as="ul"
      axis="y"
      values={order}
      onReorder={setOrder}
      data-vaul-no-drag
      className="overflow-hidden rounded-xl bg-ds-surface"
      data-testid="wallet-edit-list"
    >
      {order.map((key, i) => {
        const wallet = byKey.get(key)
        if (!wallet)
          return null
        return (
          <EditRow
            key={key}
            value={key}
            wallet={wallet}
            index={addresses.indexOf(wallet)}
            last={i === order.length - 1}
            onCommit={() => commit(key)}
            onMove={delta => moveBy(key, delta)}
            onRemove={() => onRemove(wallet)}
          />
        )
      })}
    </Reorder.Group>
  )
}

function EditRow({ value, wallet, index, last, onCommit, onMove, onRemove }: {
  value: string
  wallet: Wallet
  index: number
  last: boolean
  onCommit: () => void
  onMove: (delta: number) => void
  onRemove: () => void
}) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)

  return (
    <Reorder.Item
      as="li"
      value={value}
      dragListener={false}
      dragControls={controls}
      transition={SPRING.layout}
      whileDrag={{ scale: 1.02 }}
      onDragStart={() => {
        setDragging(true)
        hapticImpact('light')
      }}
      onDragEnd={() => {
        setDragging(false)
        onCommit()
      }}
      className={cn('relative bg-ds-surface', dragging && 'z-10 shadow-e2')}
    >
      <div className="flex min-h-16 items-center gap-1 pl-1 pr-1">
        <RemoveButton wallet={wallet} onClick={onRemove} />
        <WalletAvatar wallet={wallet} className="mr-2" />
        <NameField wallet={wallet} index={index} />
        <Handle wallet={wallet} controls={controls} onMove={onMove} />
      </div>
      {!last && <span aria-hidden className="absolute bottom-0 left-[100px] right-0 h-px bg-ds-separator" />}
    </Reorder.Item>
  )
}

function RemoveButton({ wallet, onClick }: { wallet: Wallet, onClick: () => void }) {
  const { t } = useTranslation()
  const external = isExternalWallet(wallet)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={external
        ? t('ownWallet.switcher.disconnectA11y', { name: wallet.name, defaultValue: 'Disconnect {{name}}' })
        : t('ownWallet.switcher.removeA11y', { name: wallet.name, defaultValue: 'Remove {{name}}' })}
      className="flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      data-testid="wallet-remove"
    >
      <span aria-hidden className="flex size-[22px] items-center justify-center rounded-full bg-ds-danger-solid text-white">
        <Minus className="size-4" strokeWidth={3} />
      </span>
    </button>
  )
}

function NameField({ wallet, index }: { wallet: Wallet, index: number }) {
  const { t } = useTranslation()
  const renameWallet = useWalletStore(s => s.renameWallet)
  const [draft, setDraft] = useState(wallet.name ?? '')

  useEffect(() => {
    setDraft(wallet.name ?? '')
  }, [wallet.name])

  const save = () => {
    const next = draft.trim()
    if (!next) {
      // An empty name is not a name: keep the old one.
      setDraft(wallet.name ?? '')
      return
    }
    if (next !== wallet.name) {
      renameWallet(index, next)
      track('wallet_renamed', { wallet_type: wallet.kind })
    }
  }

  return (
    <label className="flex min-w-0 flex-1 flex-col py-2">
      <span className="sr-only">{t('ownWallet.switcher.nameLabel', 'Wallet name')}</span>
      <input
        value={draft}
        maxLength={WALLET_NAME_MAX}
        enterKeyHint="done"
        autoComplete="off"
        spellCheck={false}
        onChange={e => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter')
            e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(wallet.name ?? '')
            e.currentTarget.blur()
          }
        }}
        className="h-9 w-full min-w-0 rounded-lg bg-ds-fill px-2.5 text-body text-ds-text caret-ds-accent outline-none placeholder:text-ds-text-tertiary focus-visible:ring-2 focus-visible:ring-ds-accent"
        data-testid="wallet-name-input"
      />
      <span className="tabular mt-0.5 px-2.5 text-caption text-ds-text-secondary">{short(wallet.address)}</span>
    </label>
  )
}

function Handle({ wallet, controls, onMove }: { wallet: Wallet, controls: DragControls, onMove: (delta: number) => void }) {
  const { t } = useTranslation()
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onMove(e.key === 'ArrowUp' ? -1 : 1)
    }
  }
  return (
    <button
      type="button"
      aria-label={t('ownWallet.switcher.reorderA11y', { name: wallet.name, defaultValue: 'Move {{name}}. Use the arrow keys.' })}
      onPointerDown={(e) => {
        e.preventDefault()
        controls.start(e)
      }}
      onKeyDown={onKeyDown}
      className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-ds-text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ds-accent active:cursor-grabbing"
      data-testid="wallet-reorder"
    >
      <GripVertical className="size-5" aria-hidden />
    </button>
  )
}
