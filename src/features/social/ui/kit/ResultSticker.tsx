import { prefersReducedMotion, SPRING } from '@/shared/lib/motion'
import { hapticNotify } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Spinner } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect, useRef } from 'react'

/**
 * Sticker slot of a result Placeholder (spec 016): a spinner while the chain
 * confirms, then the moment's sticker pops in (M6, plays once) with a short confetti burst. The confetti
 * draws on its own canvas around the sticker, above the text, so it never
 * covers the title, the amount or the actions. Confirmed only, never "submitted".
 */
export function ResultSticker({ confirmed, moment = 'requestPaid' }: {
  confirmed: boolean
  /** The success sticker: a paid request (🎉) or a claimed check (💝). */
  moment?: 'requestPaid' | 'checkClaimed'
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const fired = useRef(false)

  useEffect(() => {
    if (!confirmed || fired.current)
      return
    fired.current = true
    hapticNotify('success')
    if (prefersReducedMotion() || !canvas.current)
      return
    const el = canvas.current
    let cancelled = false
    void import('canvas-confetti').then(({ default: confetti }) => {
      if (cancelled)
        return
      const burst = confetti.create(el, { resize: true, disableForReducedMotion: true })
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--ds-accent').trim()
      void burst({
        particleCount: 46,
        spread: 100,
        startVelocity: 26,
        gravity: 0.9,
        ticks: 120,
        scalar: 0.8,
        origin: { x: 0.5, y: 0.75 },
        colors: accent ? [accent, '#34c759', '#ffd60a'] : ['#34c759', '#ffd60a'],
      })
    }).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [confirmed])

  return (
    <span className="relative flex size-[120px] items-center justify-center">
      {/* Burst area: the sticker's row only (no text inside it). */}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-36 w-72 -translate-x-1/2" />
      {confirmed
        ? (
            <m.span
              key="ok"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING.pop}
              aria-hidden
              className="relative flex size-[120px] items-center justify-center"
            >
              <Sticker name={STICKER_FOR[moment]} size={120} loop="once" />
            </m.span>
          )
        : (
            <span key="wait" aria-hidden className="relative flex size-24 items-center justify-center rounded-full bg-ds-fill-strong">
              <Spinner size="l" />
            </span>
          )}
    </span>
  )
}
