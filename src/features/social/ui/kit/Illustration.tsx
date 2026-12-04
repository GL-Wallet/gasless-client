import type { LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { AtSign, HandCoins, Receipt, ShieldCheck, Ticket, TicketCheck } from 'lucide-react'

/**
 * Illustration slot (spec 016). Artwork is not drawn yet: each slot shows a
 * quiet glyph on the accent tint, and `data-illustration` names the asset the
 * designer will deliver (Lottie or SVG, light and dark). Same box size as the
 * final art, so nothing reflows when it lands.
 */
export type IllustrationName =
  | 'request' // payment request: a hand holding a coin
  | 'request-incoming' // someone asks you to pay
  | 'receipt' // receipt card
  | 'check' // a check / gift ticket
  | 'check-claim' // opening a check
  | 'username' // @ handle card

const GLYPH: Record<IllustrationName, LucideIcon> = {
  'request': HandCoins,
  'request-incoming': HandCoins,
  'receipt': Receipt,
  'check': Ticket,
  'check-claim': TicketCheck,
  'username': AtSign,
}

export function Illustration({ name, size = 96, className }: { name: IllustrationName, size?: 64 | 80 | 96, className?: string }) {
  const Glyph = GLYPH[name] ?? ShieldCheck
  return (
    <span
      aria-hidden
      data-illustration={name}
      style={{ width: size, height: size }}
      className={cn('relative inline-flex shrink-0 items-center justify-center rounded-[30%] bg-ds-accent-tint text-ds-link', className)}
    >
      <Glyph strokeWidth={1.6} style={{ width: size * 0.46, height: size * 0.46 }} />
    </span>
  )
}
