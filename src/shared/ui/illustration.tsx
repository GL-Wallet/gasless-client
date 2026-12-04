import { cn } from '@/shared/lib/utils'

/**
 * Illustration slots (spec 006). Screens name the slot; the visual work fills
 * ILLUSTRATIONS with light/dark assets (or Lottie later) without touching the
 * screens. Until then a slot renders a quiet, theme-coloured placeholder.
 * Our own art only: no Telegram, Wallet or third-party characters.
 */
export type IllustrationName = 'hero-emblem'

const ILLUSTRATIONS: Partial<Record<IllustrationName, { light: string, dark: string }>> = {
  // TODO(visual): 'hero-emblem': { light: '/illustrations/hero-emblem-light.webp', dark: '/illustrations/hero-emblem-dark.webp' },
}

export function Illustration({ name, className }: { name: IllustrationName, className?: string }) {
  const asset = ILLUSTRATIONS[name]
  if (asset) {
    return (
      <picture className={cn('pointer-events-none block select-none', className)} data-illustration={name}>
        <source srcSet={asset.dark} media="(prefers-color-scheme: dark)" />
        <img src={asset.light} alt="" className="size-full object-contain" draggable={false} />
      </picture>
    )
  }
  return (
    <div
      aria-hidden
      data-illustration={name}
      data-placeholder
      className={cn('pointer-events-none rounded-full', className)}
      style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--ds-accent) 24%, transparent), color-mix(in srgb, var(--ds-accent) 7%, transparent) 60%, transparent)' }}
    />
  )
}
