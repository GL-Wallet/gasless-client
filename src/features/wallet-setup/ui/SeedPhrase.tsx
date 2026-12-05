import type { ClipboardEvent, MouseEvent } from 'react'
import type { PropsWithClassname } from '@/shared/types/react'
import { Button, Caption, Subheadline, Tappable } from '@telegram-apps/telegram-ui'
import { Eye, EyeOff } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DURATION, EASE_EXIT, EASE_IOS } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ParticleField } from '@/shared/ui/particle-field'
import { WordGrid, wordGridHeight } from '@/shared/ui/word-grid'

interface Props {
  seedPhrase: string[] | null
  /** Word count while `seedPhrase` is still null. Default 12. */
  length?: number
  onReveal?: () => void
  /** Controlled mode: the page owns the state (e.g. a MainButton "Show the words"). */
  revealed?: boolean
  onRevealedChange?: (revealed: boolean) => void
  /** Hide the words while something covers them (a sheet), without forgetting the reveal. */
  concealed?: boolean
  /** Show the "Hide words" row under the card. Default true; the setup page has its own row. */
  hideControl?: boolean
}

// Telegram spoiler timing: the words fade in over 200 ms while the dot field
// dissolves over 300 ms (it fades, blurs and spreads a little, like the
// particles scattering); hiding again is 180 ms. Both states share one grid
// cell, so there is never an empty frame.
const fade = {
  // Blur to sharp (300 ms): the words come into focus as the dots scatter.
  initial: { opacity: 0, filter: 'blur(8px)' },
  animate: { opacity: 1, filter: 'blur(0px)', transition: { duration: 0.3, ease: EASE_IOS } },
  exit: { opacity: 0, transition: { duration: DURATION.fast, ease: EASE_EXIT } },
}
const dissolve = {
  initial: { opacity: 0 },
  animate: { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: DURATION.fast, ease: EASE_IOS } },
  exit: { opacity: 0, scale: 1.04, filter: 'blur(6px)', transition: { duration: 0.3, ease: [0, 0, 0.2, 1] as const } },
}

const block = (e: ClipboardEvent | MouseEvent) => e.preventDefault()

/**
 * The words are not in the DOM until the user taps reveal: an overlay over
 * rendered text can be read through, selected, or picked up by screen readers
 * and page capture. Revealed words can't be selected or copied (no clipboard
 * copy of the phrase), and they hide again when the app goes to the background.
 *
 * Words run down two columns (1–6, 7–12), the way people write them on paper,
 * in one grouped card. Hidden, the card is one Telegram spoiler (one field of
 * drifting dots) with one centred "Tap to reveal" (spec 012 round 2). Hiding
 * again: the "Hide words" row under the card (or the page's own row). `seedPhrase` null = the wallet
 * is still being created: the hidden block shows, untappable, in its final size.
 */
export function SeedPhrase({
  seedPhrase,
  length = 12,
  onReveal,
  revealed,
  onRevealedChange,
  concealed = false,
  hideControl = true,
  className,
}: PropsWithClassname<Props>) {
  const [ownRevealed, setOwnRevealed] = useState(false)
  const isControlled = revealed !== undefined
  const isRevealed = isControlled ? revealed : ownRevealed
  const setIsRevealed = (next: boolean) => {
    if (!isControlled)
      setOwnRevealed(next)
    onRevealedChange?.(next)
  }
  const { t } = useTranslation()

  useEffect(() => {
    if (!isRevealed)
      return
    const onVisibility = () => {
      if (document.visibilityState === 'hidden')
        setIsRevealed(false)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setIsRevealed is stable in effect
  }, [isRevealed])

  const count = seedPhrase?.length ?? length
  const reveal = () => {
    if (!seedPhrase || concealed)
      return
    hapticSelection()
    setIsRevealed(true)
    onReveal?.()
  }

  const showWords = isRevealed && !concealed && !!seedPhrase
  // The hidden block is as tall as the word cards, so revealing moves nothing.
  const height = wordGridHeight(count)

  return (
    <div className={cn('w-full', className)}>
      <div className="grid">
        <AnimatePresence initial={false}>
          {showWords
            ? (
                <m.div
                  key="words"
                  {...fade}
                  aria-label={t('onboarding.seed.words', 'Recovery phrase, {{count}} words', { count })}
                  onCopy={block}
                  onCut={block}
                  onContextMenu={block}
                  className="col-start-1 row-start-1 select-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
                >
                  <WordGrid words={seedPhrase ?? []} />
                </m.div>
              )
            : (
                <m.div key="hidden" {...dissolve} className="relative col-start-1 row-start-1">
                  {/* One block, no rows or separators: Telegram's spoiler dots drift over it. */}
                  <div aria-hidden className="relative overflow-hidden rounded-input bg-ds-surface text-ds-hint dark:text-ds-text" style={{ height }}>
                    <ParticleField className="opacity-55 dark:opacity-100" />
                  </div>
                  <Tappable
                    Component="button"
                    type="button"
                    onClick={reveal}
                    disabled={!seedPhrase || concealed}
                    className="group !absolute inset-0 z-[2] flex items-center justify-center rounded-input text-ds-text outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
                  >
                    {/* One centred affordance on the particle field (Telegram spoiler grammar). */}
                    {/* Solid plate, not `backdrop-blur-md`: this pill sits ON the
                        particle canvas, so a blur here re-rasters its backdrop every
                        frame the canvas repaints (60x/s). The dots behind are 1 px;
                        the tint is what reads, and the layer is now opaque paint. */}
                    <span className="flex flex-col items-center gap-1 rounded-card bg-ds-surface/95 px-6 py-4 transition-transform duration-150 group-active:scale-95">
                      <Eye className="mb-1 size-7" strokeWidth={1.75} aria-hidden />
                      <Subheadline level="1" weight="2">{t('onboarding.seed.tapToReveal', 'Tap to reveal')}</Subheadline>
                      <Caption level="1" className="text-ds-text-secondary">{t('onboarding.seed.revealHint', 'Make sure no one is watching')}</Caption>
                    </span>
                  </Tappable>
                </m.div>
              )}
        </AnimatePresence>
      </div>

      {hideControl && (
        // Fixed height, so the hide action appearing moves nothing.
        <div className="mt-1 flex h-11 items-center justify-center">
          {showWords && (
            <Button mode="plain" size="s" before={<EyeOff className="size-4" aria-hidden />} onClick={() => setIsRevealed(false)}>
              {t('wallet.setup.seedPhrase.reveal.hide')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
