import type { Wallet } from '@/entities/wallet'
import { isExternalWallet } from '@/entities/wallet'
import { cn } from '@/shared/lib/utils'
import { Avatar } from '@telegram-apps/telegram-ui'
import { Link2 } from 'lucide-react'

const SIZES = {
  24: { box: 'size-6 text-[11px]', mark: 'size-3 -bottom-0.5 -right-0.5 [&_svg]:size-2' },
  40: { box: 'size-10 text-[17px]', mark: 'size-5 -bottom-1 -right-1 [&_svg]:size-3' },
  72: { box: '!size-[72px] text-[28px]', mark: 'size-7 bottom-0 right-0 [&_svg]:size-4' },
} as const

/** Hue from the address: the same wallet always has the same colour. */
export function walletHue(address: string) {
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

/**
 * Wallet identicon (spec 015): the first letter of its name on a gradient
 * derived from the address, so two wallets named alike still look apart. A
 * connected wallet carries a small link mark in the corner: its keys live in
 * another app.
 */
export function WalletAvatar({ wallet, size = 40, className }: { wallet: Pick<Wallet, 'address' | 'name' | 'kind'>, size?: 24 | 40 | 72, className?: string }) {
  const h = walletHue(wallet.address)
  const letter = (wallet.name?.trim()[0] ?? wallet.address[1] ?? 'W').toUpperCase()
  const look = SIZES[size]
  return (
    <span aria-hidden className={cn('relative inline-flex shrink-0', className)}>
      <Avatar
        size={size === 72 ? 96 : size}
        acronym={letter}
        className={cn('!font-semibold [&_*]:!text-white', look.box)}
        // Generated per address, so it cannot be a token. White bold text stays >= 3:1.
        style={{ background: `linear-gradient(135deg, hsl(${h} 62% 50%), hsl(${(h + 40) % 360} 66% 38%))`, color: '#fff' }}
      />
      {isExternalWallet(wallet as Wallet) && (
        <span className={cn('absolute flex items-center justify-center rounded-full bg-ds-surface text-ds-link ring-2 ring-ds-surface', look.mark)}>
          <Link2 strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}
