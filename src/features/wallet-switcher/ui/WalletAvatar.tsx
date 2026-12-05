import type { Wallet } from '@/entities/wallet'
import { Link2 } from 'lucide-react'
import { isExternalWallet } from '@/entities/wallet'
import { cn } from '@/shared/lib/utils'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'

const MARK = {
  24: 'size-3 -bottom-0.5 -right-0.5 [&_svg]:size-2',
  40: 'size-5 -bottom-1 -right-1 [&_svg]:size-3',
  72: 'size-7 bottom-0 right-0 [&_svg]:size-4',
} as const

/** One letter for a wallet: its name's initial, else a letter of the address. */
function initial(wallet: Pick<Wallet, 'address' | 'name'>) {
  return (wallet.name?.trim()[0] ?? wallet.address[1] ?? 'W').toUpperCase()
}

/**
 * A wallet's own picture (spec 015): the first letter of its name on the
 * address-seeded gradient, so two wallets named alike still look apart. The
 * circle is IdentityAvatar, the one identity avatar in the app (forensic #6),
 * so a wallet and a person never look like two different systems. A connected
 * wallet carries a small link mark in the corner: its keys live in another app.
 * A wallet whose app we know shows that app's logo instead (WalletMark).
 */
export function WalletAvatar({ wallet, size = 40, className }: { wallet: Pick<Wallet, 'address' | 'name' | 'kind'>, size?: 24 | 40 | 72, className?: string }) {
  return (
    <span aria-hidden className={cn('relative inline-flex shrink-0', className)}>
      {/* A one-character name: avatarInitials() keeps a single word at one letter,
          so the circle shows the wallet's initial, not two. */}
      <IdentityAvatar address={wallet.address} name={initial(wallet)} size={size} />
      {isExternalWallet(wallet as Wallet) && (
        <span className={cn('absolute flex items-center justify-center rounded-full bg-ds-surface text-ds-link ring-2 ring-ds-surface', MARK[size])}>
          <Link2 strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}
