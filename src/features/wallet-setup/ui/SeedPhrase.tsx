import type { PropsWithClassname } from '@/shared/types/react'
import type { ClipboardEvent, MouseEvent } from 'react'
import { DURATION, EASE_EXIT, EASE_IOS } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Button, Caption, Spoiler } from '@telegram-apps/telegram-ui'
import { Eye, EyeOff } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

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
}

// Telegram spoiler timing: reveal 200 ms ease-out, hide 180 ms; the two
// states crossfade in one grid cell, so there is never an empty frame.
const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2, ease: EASE_IOS } },
  exit: { opacity: 0, transition: { duration: DURATION.fast, ease: EASE_EXIT } },
}

const block = (e: ClipboardEvent | MouseEvent) => e.preventDefault()

/**
 * The words are not in the DOM until the user taps reveal: an overlay over
 * rendered text can be read through, selected, or picked up by screen readers
 * and page capture. Revealed words can't be selected or copied (no clipboard
 * copy of the phrase), and they hide again when the app goes to the background.
 *
 * Words run down two columns (1–6, 7–12), the way people write them on paper.
 * Hidden, the block is one Telegram spoiler (one particle field) with one
 * centred "Tap to reveal" (spec 012 round 1). `seedPhrase` null = the wallet
 * is still being created: the hidden block shows, untappable, in its final size.
 */
export function SeedPhrase({
  seedPhrase,
  length = 12,
  onReveal,
  revealed,
  onRevealedChange,
  concealed = false,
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

  const rows = Math.ceil(count / 2)
  const showWords = isRevealed && !concealed && !!seedPhrase

  // One 2-column grid (1-6 left, 7-12 right, the way people write it down);
  // the hidden block has the same size, so revealing moves nothing.
  const cell = 'flex h-11 items-center gap-2.5 rounded-xl bg-ds-surface px-3'
  const gridStyle = { gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }

  return (
    <div className={cn('w-full', className)}>
      <div className="grid">
        <AnimatePresence initial={false}>
          {showWords
            ? (
                <m.ol
                  key="words"
                  {...fade}
                  aria-label={t('onboarding.seed.words', 'Recovery phrase, {{count}} words', { count })}
                  onCopy={block}
                  onCut={block}
                  onContextMenu={block}
                  className="col-start-1 row-start-1 grid select-none grid-flow-col grid-cols-2 gap-2 [-webkit-touch-callout:none] [-webkit-user-select:none]"
                  style={gridStyle}
                >
                  {(seedPhrase ?? []).map((word, i) => (
                    // Position is the identity of a word in the phrase.
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={i} className={cell}>
                      <span className="tabular w-5 shrink-0 text-right text-subhead text-ds-text-secondary">{i + 1}</span>
                      <span className="truncate text-body font-semibold tracking-[0.01em] text-ds-text">{word}</span>
                    </li>
                  ))}
                </m.ol>
              )
            : (
                <m.div key="hidden" {...fade} className="relative col-start-1 row-start-1">
                  <Spoiler
                    visible={false}
                    aria-hidden
                    onClick={reveal}
                    className={cn(
                      '!block rounded-2xl',
                      '[&::before]:rounded-2xl [&::before]:!bg-ds-surface',
                      seedPhrase && !concealed ? 'cursor-pointer' : 'pointer-events-none',
                    )}
                  >
                    {/* Same size as the words; nothing from the phrase is in here. */}
                    <div className="grid grid-flow-col grid-cols-2 gap-2" style={gridStyle}>
                      {Array.from({ length: count }, (_, i) => <span key={i} className={cell} />)}
                    </div>
                  </Spoiler>
                  <button
                    type="button"
                    onClick={reveal}
                    disabled={!seedPhrase || concealed}
                    className="group absolute inset-0 z-[2] flex items-center justify-center rounded-2xl text-ds-text outline-none"
                  >
                    {/* One centred affordance on the particle field (Telegram spoiler grammar). */}
                    <span className="flex flex-col items-center gap-1 rounded-2xl bg-ds-surface/85 px-5 py-3 backdrop-blur-md group-focus-visible:ring-2 group-focus-visible:ring-ds-accent group-active:opacity-80">
                      <Eye className="size-6" strokeWidth={1.75} aria-hidden />
                      <Caption level="1" weight="2">{t('onboarding.seed.tapToReveal', 'Tap to reveal')}</Caption>
                    </span>
                  </button>
                </m.div>
              )}
        </AnimatePresence>
      </div>

      {/* Fixed height under the card, so the hide action appearing moves nothing. */}
      <div className="mt-1 flex h-11 items-center justify-center">
        {showWords && (
          <Button mode="plain" size="s" before={<EyeOff className="size-4" aria-hidden />} onClick={() => setIsRevealed(false)}>
            {t('wallet.setup.seedPhrase.reveal.hide')}
          </Button>
        )}
      </div>
    </div>
  )
}
