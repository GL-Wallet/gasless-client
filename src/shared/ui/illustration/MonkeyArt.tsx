import { useReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { useAnimate } from 'motion/react'
import { useEffect, useRef } from 'react'

export type MonkeyMood = 'peek' | 'hide' | 'oops'

const DIR = `${import.meta.env.BASE_URL}stickers/tg/`
/**
 * Three still frames of the Telegram see-no-evil emoji (artwork (c) Telegram,
 * approval pending, see sticker-registry.ts): eyes open, covering its eyes,
 * and surprised. Stills, not the animation, so a mood swap never restarts or
 * flashes the sticker.
 */
const FRAMES: Record<MonkeyMood, string> = {
  peek: `${DIR}see-no-evil.peek.webp`,
  hide: `${DIR}see-no-evil.hide.webp`,
  oops: `${DIR}see-no-evil.oops.webp`,
}

if (typeof Image !== 'undefined') {
  for (const src of Object.values(FRAMES)) {
    const img = new Image()
    img.src = src
    void img.decode?.().catch(() => {})
  }
}

/**
 * Passcode monkey (Walt's passcode beat, own timing): it looks at you while
 * the row is empty, covers its eyes as soon as you type, and looks surprised
 * on a mismatch. The three frames are stacked and crossfade in 120 ms; a new
 * mood also gives one small squash (transform only, off under reduced motion).
 * Decorative.
 */
export function MonkeyArt({ mood, size = 96, className }: { mood: MonkeyMood, size?: number, className?: string }) {
  const reduced = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const last = useRef(mood)
  useEffect(() => {
    if (last.current === mood)
      return
    last.current = mood
    if (reduced || !scope.current)
      return
    void animate(scope.current, { scale: [mood === 'oops' ? 0.88 : 0.95, 1] }, { type: 'spring', stiffness: 520, damping: 18 })
  }, [mood, reduced, animate, scope])
  return (
    <span
      ref={scope}
      aria-hidden
      className={cn('relative inline-block shrink-0', className)}
      style={{ width: size, height: size }}
    >
      {(Object.keys(FRAMES) as MonkeyMood[]).map(k => (
        <img
          key={k}
          src={FRAMES[k]}
          alt=""
          draggable={false}
          decoding="sync"
          className="absolute inset-0 size-full select-none transition-opacity duration-[120ms] ease-out"
          style={{ opacity: k === mood ? 1 : 0 }}
        />
      ))}
    </span>
  )
}
