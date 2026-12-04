import type { PropsWithClassname } from '@/shared/types/react'
import type { ClipboardEvent, MouseEvent } from 'react'
import { DURATION, EASE_IOS } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Spoiler } from '@telegram-apps/telegram-ui'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  seedPhrase: string[] | null
  onReveal?: () => void
  /** Controlled mode: the page owns the state (e.g. a MainButton "Show the words"). */
  revealed?: boolean
  onRevealedChange?: (revealed: boolean) => void
  /** Hide the words while something covers them (a sheet), without forgetting the reveal. */
  concealed?: boolean
}

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.fast, ease: EASE_IOS } },
  exit: { opacity: 0, transition: { duration: DURATION.exit, ease: EASE_IOS } },
}

const block = (e: ClipboardEvent | MouseEvent) => e.preventDefault()

/**
 * The words are not in the DOM until the user taps reveal: an overlay over
 * rendered text can be read through, selected, or picked up by screen readers
 * and page capture. Revealed words can't be selected or copied (no clipboard
 * copy of the phrase), and they hide again when the app goes to the background.
 *
 * Words run down two columns (1–6, 7–12), the way people write them on paper.
 */
export function SeedPhrase({
  seedPhrase,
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

  if (!seedPhrase)
    return null

  const reveal = () => {
    hapticImpact('light')
    setIsRevealed(true)
    onReveal?.()
  }

  const rows = Math.ceil(seedPhrase.length / 2)
  const showWords = isRevealed && !concealed

  // One 2-column grid (1-6 left, 7-12 right, the way people write it down) for
  // both states: masked cells before the reveal, the words after.
  const cell = 'flex h-11 items-center gap-2.5 rounded-xl bg-ds-surface px-3'
  const gridStyle = { gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }

  return (
    <div className={cn('w-full', className)}>
      <div className="relative">
        {showWords
          ? (
              <m.ol
                key="words"
                {...fade}
                aria-label={t('onboarding.seed.words', 'Recovery phrase, {{count}} words', { count: seedPhrase.length })}
                onCopy={block}
                onCut={block}
                onContextMenu={block}
                className="grid select-none grid-flow-col grid-cols-2 gap-2 [-webkit-touch-callout:none] [-webkit-user-select:none]"
                style={gridStyle}
              >
                {seedPhrase.map((word, i) => (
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
              // TGUI Spoiler (Telegram's own hidden-text look) over masked
              // cells: numbers only, no words in the DOM until the tap.
              <div className="relative">
                <Spoiler visible={false} aria-hidden tabIndex={-1} onClick={concealed ? undefined : reveal} className="!block cursor-pointer rounded-xl [&::before]:rounded-xl [&::before]:!bg-transparent [&::before]:!opacity-25">
                  <div aria-hidden className="grid grid-flow-col grid-cols-2 gap-2" style={gridStyle}>
                    {Array.from({ length: seedPhrase.length }, (_, i) => (

                      <span key={i} className={cell}>
                        <span className="tabular w-5 shrink-0 text-right text-subhead text-ds-text-secondary">{i + 1}</span>
                        <span className="h-3.5 rounded-full bg-ds-text/15" style={{ width: `${45 + ((i * 37) % 40)}%` }} />
                      </span>
                    ))}
                  </div>
                </Spoiler>
                <div className={cn('pointer-events-none absolute inset-0 z-[2] flex items-center justify-center', concealed && 'invisible')}>
                  <button
                    type="button"
                    onClick={reveal}
                    disabled={concealed}
                    className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full bg-ds-surface px-5 py-3 text-headline text-ds-link shadow-e2 outline-none active:opacity-80 focus-visible:ring-2 focus-visible:ring-ds-accent"
                  >
                    <Eye className="size-5" aria-hidden />
                    {t('onboarding.seed.tapToReveal', 'Tap to reveal')}
                  </button>
                </div>
              </div>
            )}
      </div>

      <div className="mt-2 flex min-h-11 items-center justify-center gap-4">
        {showWords
          ? (
              <>
                <span className="flex items-center gap-1.5 text-footnote text-ds-text-secondary">
                  <Lock className="size-3.5" aria-hidden />
                  {t('onboarding.seed.copyOff', 'Copying is off for safety')}
                </span>
                <button
                  type="button"
                  onClick={() => setIsRevealed(false)}
                  className="flex min-h-11 items-center gap-1.5 px-2 text-subhead text-ds-link-strong outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
                >
                  <EyeOff className="size-4" aria-hidden />
                  {t('wallet.setup.seedPhrase.reveal.hide')}
                </button>
              </>
            )
          : (
              <span className="text-footnote text-ds-text-secondary">{t('wallet.setup.seedPhrase.reveal.description')}</span>
            )}
      </div>
    </div>
  )
}
