import { cn } from '@/shared/lib/utils'

/**
 * Gasless lockup: the bolt mark and the name in one SVG (Walt keeps its
 * wordmark as one 20 pt tall piece, 6-8 pt over the title). Drawn in the
 * current text colour. `size` is the height in px.
 */
export function Wordmark({ size = 24, title, className }: { size?: number, title?: string, className?: string }) {
  return (
    <svg
      viewBox="0 0 112 28"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('block shrink-0', className)}
      style={{ height: size, width: (size * 112) / 28 }}
    >
      <circle cx="14" cy="14" r="14" fill="currentColor" opacity="0.24" />
      <path d="M15.7 4.9 7.8 15.4h5l-1.2 7.7 8.2-10.9h-5.1l1-7.3Z" fill="currentColor" />
      <text
        x="34"
        y="21"
        fill="currentColor"
        textLength="76"
        lengthAdjust="spacingAndGlyphs"
        style={{ font: '700 21px/1 -apple-system, BlinkMacSystemFont, "SF Pro Display", Roboto, "Helvetica Neue", sans-serif', letterSpacing: '-0.02em' }}
      >
        Gasless
      </text>
    </svg>
  )
}
