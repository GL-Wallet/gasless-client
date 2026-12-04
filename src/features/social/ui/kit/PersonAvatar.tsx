import { cn } from '@/shared/lib/utils'

/**
 * Avatar for a person in social payments: the initials of a known name (the
 * requester, you), else two characters of the address. The colour always
 * comes from the address, so the same wallet keeps the same colour. Matches
 * AddressAvatar in wallet-home, which has no name input.
 */
export function PersonAvatar({ address, name, size = 40 }: { address: string, name?: string | null, size?: 40 | 48 }) {
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  const initials = name?.trim()
    ? name.trim().split(/\s+/).slice(0, 2).map(w => [...w][0]).join('').toUpperCase()
    : address.slice(1, 3).toUpperCase()
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        size === 40 ? 'size-10 text-[15px]' : 'size-12 text-[17px]',
      )}
      // Generated per address, so it cannot be a token. White text stays >= 3:1 (large, bold).
      style={{ background: `linear-gradient(135deg, hsl(${h} 60% 52%), hsl(${(h + 40) % 360} 65% 40%))` }}
      aria-hidden
    >
      {initials}
    </span>
  )
}
