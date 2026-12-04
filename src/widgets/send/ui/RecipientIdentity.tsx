import { shortAddress } from '@/features/wallet-actions/transfer'
import { cn } from '@/shared/lib/utils'
import { Tappable } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

function initials(label: string) {
  const words = label.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

/** Four numbers from the address (FNV-1a), so every address gets its own look. */
function addressSeed(address: string) {
  let h = 0x811C9DC5
  for (const ch of address) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  // murmur3 finaliser: nearby addresses land far apart on the hue wheel.
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  let g = 0
  for (const ch of address.slice(1).split('').reverse().join('')) g = (g * 33 + ch.charCodeAt(0)) >>> 0
  return [h % 360, (h >>> 9) % 100, (h >>> 17) % 100, g % 360] as const
}

/**
 * A smooth per-address "blockie blur": three soft colour blobs whose hues and
 * positions come from the address, so two recipients never look the same
 * (Walt's round avatars, not a pixel identicon and not one shared glyph).
 */
function addressAvatarBackground(address: string) {
  const [h, a, b, c] = addressSeed(address)
  // One hue family per address (so two addresses read apart at a glance), with a
  // light blob and a deep blob placed by the address: a soft, unique blur.
  const h2 = (h + 18 + (a % 24)) % 360
  // The accent hue is independent of the base, so two similar bases still differ.
  const accent = (c + (Math.abs(c - h) < 60 ? 120 : 0)) % 360
  return [
    `radial-gradient(60% 60% at ${18 + (a % 45)}% ${14 + (b % 35)}%, hsl(${h} 90% 74% / .95) 0%, transparent 70%)`,
    `radial-gradient(70% 70% at ${88 - (b % 35)}% ${86 - (a % 30)}%, hsl(${accent} 85% 58% / .9) 0%, transparent 70%)`,
    `linear-gradient(${(b * 3.6) | 0}deg, hsl(${h} 70% 50%), hsl(${h2} 75% 32%))`,
  ].join(', ')
}

/**
 * Contact avatar: a saved name shows its initials on the address gradient; a
 * bare address shows the address's own soft blob gradient (letters taken from
 * an address meant nothing).
 */
export function ContactAvatar({ address, label, size = 40 }: { address: string, label?: string, size?: 28 | 40 | 48 }) {
  return (
    <span
      aria-hidden
      className={cn(
        'walt-initials flex shrink-0 items-center justify-center rounded-full',
        size === 28 ? 'walt-initials--xs size-7' : size === 40 ? 'walt-initials--s size-10' : 'size-12',
      )}
      // Generated per address, so not a token.
      style={{ background: addressAvatarBackground(address) }}
    >
      {label ? initials(label) : null}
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
    <Tappable
      Component="button"
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={t('send.identity.sendTo', { defaultValue: 'Send to {{name}}', name: name ? `${name}, ${shortAddress(address)}` : address })}
      className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-card py-1 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70"
    >
      <ContactAvatar address={address} label={name} size={48} />
      <span className="w-full truncate text-center text-footnote text-ds-text">{name ?? shortAddress(address, 3, 3)}</span>
    </Tappable>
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
