interface GaslessMarkProps {
  size?: number
  /** 'icon': the app-icon squircle. 'glyph': the mark alone, in currentColor. */
  variant?: 'icon' | 'glyph'
  /** Next to visible "Gasless" text: hide it from screen readers (no double name). */
  decorative?: boolean
  className?: string
}

/**
 * Proposed Gasless mark (spec 011): a G whose stroke ends in an up-right arrow
 * (a transfer that needs no gas), with the spark from the mascot. A proposal for
 * the owner, not a final logo; the old wordmark (shared/ui/logo) stays until chosen.
 * Icon colours follow the identity tokens (--gl-icon-bg/--gl-icon-fg).
 */
export function GaslessMark({ size = 64, variant = 'icon', decorative, className }: GaslessMarkProps) {
  const glyph = (
    <g fill="none" stroke={variant === 'icon' ? 'var(--gl-icon-fg, #c6f432)' : 'currentColor'} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M70 34 A24 24 0 1 0 74 58 H54" />
      <path d="M62 24 L74 22 L72 34" strokeWidth="7" />
    </g>
  )
  if (variant === 'glyph') {
    return (
      <svg aria-hidden width={size} height={size} viewBox="18 14 64 64" className={className}>
        {glyph}
      </svg>
    )
  }
  return (
    <svg {...(decorative ? { 'aria-hidden': true } : { 'role': 'img', 'aria-label': 'Gasless' })} width={size} height={size} viewBox="0 0 100 100" className={className}>
      {/* iOS-like continuous-corner squircle */}
      <path d="M50 0 C88 0 100 12 100 50 C100 88 88 100 50 100 C12 100 0 88 0 50 C0 12 12 0 50 0 Z" fill="var(--gl-icon-bg, #0e110d)" />
      <g transform="translate(1 4)">{glyph}</g>
    </svg>
  )
}
