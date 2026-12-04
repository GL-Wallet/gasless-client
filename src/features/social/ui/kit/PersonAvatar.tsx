import { cn } from '@/shared/lib/utils'

/**
 * Avatar for a person in social payments: the initials of a known name (the
 * requester, you), else two characters of the address. The colour always
 * comes from the address, so the same wallet keeps the same colour. Matches
 * AddressAvatar in wallet-home, which has no name input.
 */
export function PersonAvatar({ address, name, size = 40 }: { address: string, name?: string | null, size?: 40 | 48 | 72 | 88 }) {
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  // "@alex_m" shows "A", not "@".
  const clean = name?.trim().replace(/^@/, '')
  const initials = clean
    ? clean.split(/\s+/).slice(0, 2).map(w => [...w][0]).join('').toUpperCase()
    : address.slice(1, 3).toUpperCase()
  return (
    <span
      className={cn(
        'walt-initials flex shrink-0 items-center justify-center rounded-full',
        size === 40 ? 'walt-initials--s size-10' : size === 72 ? 'walt-initials--l size-[72px]' : size === 88 ? 'walt-initials--l size-[88px]' : 'size-12',
      )}
      // Generated per address, so it cannot be a token. White text stays >= 3:1 (large, bold).
      style={{ background: `linear-gradient(135deg, hsl(${h} 60% 52%), hsl(${(h + 40) % 360} 65% 40%))` }}
      aria-hidden
    >
      {initials}
    </span>
  )
}
