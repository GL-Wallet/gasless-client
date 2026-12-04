import { shortAddress } from '@/features/wallet-actions/transfer'
import { cn } from '@/shared/lib/utils'
import { AddressAvatar } from '@/widgets/wallet-home'
import { useTranslation } from 'react-i18next'

function initials(label: string) {
  const words = label.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

/**
 * Contact avatar: a named contact shows its initials, an unnamed address the
 * address identicon. The hue always comes from the address, so the same
 * recipient keeps its colour with or without a name.
 */
export function ContactAvatar({ address, label, size = 40 }: { address: string, label?: string, size?: 28 | 40 | 48 }) {
  if (!label)
    return <AddressAvatar address={address} size={size} />
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        size === 28 ? 'size-7 text-caption' : size === 40 ? 'size-10 text-[15px]' : 'size-12 text-[17px]',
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
      className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-2xl py-1 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70"
    >
      <ContactAvatar address={address} label={name} size={48} />
      <span className="w-full truncate text-center text-caption text-ds-text">{name ?? shortAddress(address, 3, 3)}</span>
    </button>
  )
}

/**
 * A full TRON address to check before signing: groups of four, first and last
 * group in the text colour, the middle secondary (Walt-style emphasis).
 */
export function AddressText({ address, className }: { address: string, className?: string }) {
  const groups = address.match(/.{1,4}/g) ?? [address]
  return (
    <span className={cn('tabular select-all break-words font-mono text-[15px] leading-5 tracking-tight', className)}>
      {groups.map((g, i) => (
        <span key={i} className={i === 0 || i === groups.length - 1 ? 'font-semibold text-ds-text' : 'text-ds-text-secondary'}>
          {g}
          {i < groups.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  )
}
