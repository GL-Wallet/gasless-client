import { avatarGradient, avatarInitials } from '@/shared/lib/avatar-gradient'
import { cn } from '@/shared/lib/utils'

/**
 * The one avatar for a person or an address (forensic #6): a circle whose colour
 * always comes from the address (`avatarGradient`: two soft blobs on a base), so
 * the same wallet looks the same on Home, in the Send tray, in history and in
 * social payments. A saved name (or @username) adds its initials; without a name
 * the circle stays the bare gradient (letters taken from an address meant nothing).
 *
 * Every identity circle in the app renders this: AddressAvatar and ContactAvatar
 * (widgets) and PersonAvatar (social) were the same shape and are now this one.
 * Not for token icons (CoinIcon), wallet-app logos (WalletMark) or the compound
 * history row avatar (TxAvatar): those carry an image, a glyph or a badge.
 */
export type IdentityAvatarSize = 24 | 28 | 40 | 48 | 72 | 88

// Font sizes come from .walt-initials(--xs/--s/--l) in walt.css; the box is the size itself.
const LOOK: Record<IdentityAvatarSize, string> = {
  24: 'walt-initials--xs size-6',
  28: 'walt-initials--xs size-7',
  40: 'walt-initials--s size-10',
  48: 'size-12',
  72: 'walt-initials--l size-[72px]',
  88: 'walt-initials--l size-[88px]',
}

export function IdentityAvatar({ address, name, size = 40, className }: {
  address: string
  /** A saved name or a @username; its initials are shown. */
  name?: string | null
  size?: IdentityAvatarSize
  className?: string
}) {
  // "@alex_m" shows "A", not "@".
  const clean = name?.trim().replace(/^@/, '')
  return (
    <span
      aria-hidden
      className={cn('walt-initials flex shrink-0 items-center justify-center rounded-full', LOOK[size], className)}
      // Generated per address, so it cannot be a token. White semibold text stays >= 3:1 (large, bold).
      style={{ background: avatarGradient(address) }}
    >
      {clean ? avatarInitials(clean) : null}
    </span>
  )
}
