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

export async function celebrate() {
  hapticNotify('success')
  if (prefersReducedMotion())
    return
  try {
    const { default: confetti } = await import('canvas-confetti')
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--ds-accent').trim()
    confetti({
      particleCount: 70,
      spread: 70,
      startVelocity: 38,
      gravity: 1.1,
      ticks: 160,
      origin: { y: 0.35 },
      // Accent first; the rest are neutral confetti colours (decorative, no text on them).
      colors: accent ? [accent, '#34c759', '#ffd60a', '#ffffff'] : ['#34c759', '#ffd60a', '#ffffff'],
      disableForReducedMotion: true,
    })
  }
  catch {
    // Chunk failed to load (offline): the haptic already marked the moment.
  }
}
