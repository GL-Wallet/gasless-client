import type { LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Gift, History, Layers, SearchX, Sparkles, Users } from 'lucide-react'

/**
 * Names of the illustration slots. Each one is a placeholder (a glyph on two
 * tinted rings) until the artwork lands: then this component renders the asset
 * (static image or a lazy Lottie) for the same name, and no screen changes.
 */
export type IllustrationName =
  | 'rewards-gift'
  | 'rewards-friends'
  | 'rewards-more'
  | 'activity-empty'
  | 'activity-filtered-empty'
  | 'payroll-empty'

const GLYPHS: Record<IllustrationName, LucideIcon> = {
  'rewards-gift': Gift,
  'rewards-friends': Users,
  'rewards-more': Sparkles,
  'activity-empty': History,
  'activity-filtered-empty': SearchX,
  'payroll-empty': Layers,
}

const SIZES = {
  64: { box: 'size-16', inner: 'size-12', glyph: 'size-6' },
  96: { box: 'size-24', inner: 'size-[68px]', glyph: 'size-8' },
  112: { box: 'size-28', inner: 'size-20', glyph: 'size-10' },
} as const

/** Decorative illustration slot (aria-hidden): the heading next to it carries the meaning. */
export function Illustration({ name, size = 96, className }: { name: IllustrationName, size?: keyof typeof SIZES, className?: string }) {
  const Glyph = GLYPHS[name]
  const s = SIZES[size]
  return (
    <span
      aria-hidden
      data-illustration={name}
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-ds-accent-tint/60', s.box, className)}
    >
      <span className={cn('flex items-center justify-center rounded-full bg-ds-accent-tint text-ds-link', s.inner)}>
        <Glyph className={s.glyph} strokeWidth={1.75} />
      </span>
    </span>
  )
}
