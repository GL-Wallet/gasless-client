import { m } from 'motion/react'

/** Stroke draw-on, then hold (Walt onboarding-04): corners first, then the face. */
function draw(delay: number, duration = 0.45) {
  return {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: { pathLength: { delay, duration, ease: [0.32, 0.72, 0, 1] }, opacity: { delay, duration: 0.01 } },
  } as const
}

/**
 * The Face ID glyph for the biometry step: four corner brackets and a face,
 * drawn on in about 600 ms when the step opens, in the accent colour.
 * Decorative (the title says what it is).
 */
export function FaceIdGlyph({ size = 96 }: { size?: number }) {
  const corners = [
    'M6 18V12a6 6 0 0 1 6-6h6',
    'M42 6h6a6 6 0 0 1 6 6v6',
    'M54 42v6a6 6 0 0 1-6 6h-6',
    'M18 54h-6a6 6 0 0 1-6-6v-6',
  ]
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 60 60" fill="none" className="text-ds-accent" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
      {corners.map((d, i) => <m.path key={d} d={d} stroke="currentColor" {...draw(i * 0.06, 0.32)} />)}
      <m.path d="M21 22v4" stroke="currentColor" {...draw(0.3, 0.15)} />
      <m.path d="M39 22v4" stroke="currentColor" {...draw(0.3, 0.15)} />
      <m.path d="M30 22v10h-2.5" stroke="currentColor" {...draw(0.36, 0.22)} />
      <m.path d="M22 39c4.5 4 11.5 4 16 0" stroke="currentColor" {...draw(0.45, 0.25)} />
    </svg>
  )
}
