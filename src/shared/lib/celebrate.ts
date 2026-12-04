/**
 * Success moment (spec 005 motion): success haptic plus one short confetti burst.
 * Only for a transaction confirmed on chain, never for "submitted".
 *
 * canvas-confetti is loaded lazily, after first paint, in its own chunk
 * (vite.config.ts manualChunks keeps it out of vendor). The obfuscator is set up
 * so dynamic import() specifiers survive (splitStrings off, see vite.config.ts).
 * Skipped under prefers-reduced-motion.
 */
import { prefersReducedMotion } from './motion'
import { hapticNotify } from './telegram'

export async function celebrate(opts: {
  /** Wait for the hero art to land first (ms). */
  delayMs?: number
  /** Particle life in frames; 100 fades out by ~1.6 s. Default 160. */
  ticks?: number
  /** Where the burst starts, 0 (top) to 1. Default 0.35. */
  originY?: number
} = {}) {
  hapticNotify('success')
  if (prefersReducedMotion())
    return
  try {
    const { default: confetti } = await import('canvas-confetti')
    if (opts.delayMs)
      await new Promise(resolve => setTimeout(resolve, opts.delayMs))
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--ds-accent').trim()
    confetti({
      particleCount: 70,
      spread: 70,
      startVelocity: 38,
      gravity: 1.1,
      ticks: opts.ticks ?? 160,
      origin: { y: opts.originY ?? 0.35 },
      // Accent first; the rest are neutral confetti colours (decorative, no text on them).
      colors: accent ? [accent, '#34c759', '#ffd60a', '#ffffff'] : ['#34c759', '#ffd60a', '#ffffff'],
      disableForReducedMotion: true,
    })
  }
  catch {
    // Chunk failed to load (offline): the haptic already marked the moment.
  }
}
