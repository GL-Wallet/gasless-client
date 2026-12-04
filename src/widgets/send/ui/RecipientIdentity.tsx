import { shortAddress } from '@/features/wallet-actions/transfer'
import { cn } from '@/shared/lib/utils'
import { Wallet } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function initials(label: string) {
  const words = label.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

/**
 * Contact avatar: a saved name shows its initials; a bare address a wallet
 * glyph (letters taken from an address meant nothing). The hue always comes
 * from the address.
 */
export function ContactAvatar({ address, label, size = 40 }: { address: string, label?: string, size?: 28 | 40 | 48 }) {
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  // A bare address: the same smooth per-address gradient with a wallet glyph
  // (Walt's round avatars), not a pixel identicon.
  if (!label) {
    return (
      <span
        aria-hidden
        className={cn('flex shrink-0 items-center justify-center rounded-full text-white', size === 28 ? 'size-7' : size === 40 ? 'size-10' : 'size-12')}
        style={{ background: `radial-gradient(120% 120% at 30% 20%, hsl(${h} 70% 62%), hsl(${(h + 50) % 360} 65% 38%))` }}
      >
        <Wallet className={size === 28 ? 'size-3.5' : size === 40 ? 'size-5' : 'size-6'} strokeWidth={2.2} />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={cn(
        'walt-initials flex shrink-0 items-center justify-center rounded-full',
        size === 28 ? 'walt-initials--xs size-7' : size === 40 ? 'walt-initials--s size-10' : 'size-12',
      )}
      // Same per-address gradient as AddressAvatar (generated, so not a token).
      style={{ background: `linear-gradient(135deg, hsl(${h} 60% 52%), hsl(${(h + 40) % 360} 65% 40%))` }}
    >
      {initials(label)}
    </span>
  )
}

/**
 * Contact identity, the same everywhere: avatar, then the name, then
 * "to K2…12gR". Without a name the short address is the title.
 */
export function RecipientIdentity({ address, label, username, size = 40, className }: {
  address: string
  label?: string
  username?: string
  size?: 40 | 48
  className?: string
}) {
  const { t } = useTranslation()
  const name = label || (username ? `@${username}` : undefined)
  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <ContactAvatar address={address} label={name} size={size} />
      <span className="flex min-w-0 flex-col text-left">
        <span className="truncate text-body font-medium text-ds-text">{name ?? shortAddress(address)}</span>
        <span className="tabular truncate text-subhead text-ds-text-secondary">
          {name
            ? t('send.identity.to', { defaultValue: 'to {{address}}', address: shortAddress(address) })
            : t('send.identity.tron', 'TRON address')}
        </span>
      </span>
    </span>
  )
}

/** A recipient chip for horizontal rows (Send recipient step, Home "Quick send"). */
export function RecipientChip({ address, label, username, onClick, selected }: {
  address: string
  label?: string
  username?: string
  onClick: () => void
  selected?: boolean
}) {
  const { t } = useTranslation()
  const name = label || (username ? `@${username}` : undefined)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={t('send.identity.sendTo', { defaultValue: 'Send to {{name}}', name: name ? `${name}, ${shortAddress(address)}` : address })}
      className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-card py-1 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70"
    >
      <ContactAvatar address={address} label={name} size={48} />
      <span className="w-full truncate text-center text-footnote text-ds-text">{name ?? shortAddress(address, 3, 3)}</span>
    </button>
  )
}

/**
 * A TRON address in the system font. Full (the review sheet, checked before
 * signing): groups of four, the first and last group in the text colour, the
 * middle secondary. `middle`: one line with a middle ellipsis (first and last 8),
 * the ends in the text colour.
 */
export function AddressText({ address, middle = false, className }: { address: string, middle?: boolean, className?: string }) {
  if (middle && address.length > 18) {
    return (
      <span aria-label={address} className={cn('tabular inline-flex min-w-0 whitespace-nowrap text-[15px] leading-5', className)}>
        <span aria-hidden className="font-semibold text-ds-text">{address.slice(0, 8)}</span>
        <span aria-hidden className="text-ds-text-secondary">…</span>
        <span aria-hidden className="font-semibold text-ds-text">{address.slice(-8)}</span>
      </span>
    )
  }
  const groups = address.match(/.{1,4}/g) ?? [address]
  return (
    <span className={cn('tabular select-all break-words text-[15px] leading-5', className)}>
      {groups.map((g, i) => (
        // eslint-disable-next-line react/no-array-index-key -- position is the identity of a group
        <span key={i} className={i === 0 || i === groups.length - 1 ? 'font-semibold text-ds-text' : 'text-ds-text-secondary'}>
          {g}
          {i < groups.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  )
}
