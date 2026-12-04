/**
 * "Sent" success moment (spec 005 motion): success haptic plus one short
 * confetti burst. canvas-confetti is 4.3 KB gz, so it is imported statically:
 * the production obfuscator (vite.config.ts) breaks dynamic import() resolution,
 * see spec 005 gotchas. Skipped under prefers-reduced-motion.
 */
import confetti from 'canvas-confetti'
import { prefersReducedMotion } from './motion'
import { haptic } from './telegram-haptics'

export function celebrate() {
  haptic.notify('success')
  if (prefersReducedMotion())
    return
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--tg-theme-button-color').trim() || '#2ea6ff'
  confetti({
    particleCount: 70,
    spread: 70,
    startVelocity: 38,
    gravity: 1.1,
    ticks: 160,
    origin: { y: 0.35 },
    colors: [accent, '#34c759', '#ffd60a', '#ffffff'],
    disableForReducedMotion: true,
  })
}
