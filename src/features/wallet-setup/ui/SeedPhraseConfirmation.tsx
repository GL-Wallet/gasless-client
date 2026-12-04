import type { PropsWithClassname } from '@/shared/types/react'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { shuffle } from '@/shared/utils/shuffle'
import { Caption, Chip, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { Check } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { generateUniqueRandomNumbers } from '../helpers/generateUniqueRandomNumbers'

const WORDS_TO_CHECK = 3
/** A wrong pick stays red this long, then the grid is calm again. */
const WRONG_CLEAR_MS = 800
/** The picked word flies from the grid into its slot. */
const FLY_S = 0.25

interface Flight {
  id: number
  word: string
  from: DOMRect
  to: DOMRect
}

interface Props {
  seedPhrase: string[]
  /** Called once, when the last word is right. */
  onDone: () => void
}

/**
 * Asks for WORDS_TO_CHECK words by position ("Select word #3"), in ascending
 * order, from a shuffled grid. A right pick flies into its slot; a wrong one
 * shakes red for a moment and changes nothing. All right: `onDone`.
 *
 * Layout (Walt keypad rhythm): the three 56 pt slots under the title, the
 * prompt, then the word grid anchored at the bottom in the thumb zone.
 */
export function SeedPhraseConfirmation({
  className,
  seedPhrase,
  onDone,
}: PropsWithClassname<Props>) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()

  // useSeedPhrase returns a new array on every render; key the random
  // choices on the phrase itself so a parent re-render does not reshuffle.
  const phraseKey = seedPhrase.join(' ')
  const { positions, options } = useMemo(() => {
    const words = phraseKey.split(' ')
    return {
      positions: generateUniqueRandomNumbers(
        WORDS_TO_CHECK,
        0,
        words.length - 1,
      ).sort((a, b) => a - b),
      options: shuffle(words.map((word, idx) => ({ word, idx }))),
    }
  }, [phraseKey])

  const [filled, setFilled] = useState<string[]>([])
  const [wrongOption, setWrongOption] = useState<number | null>(null)
  const [wrongCount, setWrongCount] = useState(0)
  const [flight, setFlight] = useState<Flight | null>(null)
  const slotRefs = useRef<Array<HTMLDivElement | null>>([])
  const optionRefs = useRef<Array<HTMLDivElement | null>>([])

  const step = filled.length
  const isDone = step === positions.length
  const currentNumber = isDone ? null : positions[step] + 1

  useEffect(() => {
    if (wrongOption === null)
      return
    const timer = setTimeout(setWrongOption, WRONG_CLEAR_MS, null)
    return () => clearTimeout(timer)
  }, [wrongOption, wrongCount])

  const handlePick = (optionIdx: number) => {
    if (isDone)
      return
    const { word } = options[optionIdx]
    if (word === seedPhrase[positions[step]]) {
      const from = optionRefs.current[optionIdx]?.getBoundingClientRect()
      const to = slotRefs.current[step]?.getBoundingClientRect()
      if (from && to && !reduced)
        setFlight({ id: step, word, from, to })
      setFilled(prev => [...prev, word])
      setWrongOption(null)
      if (step + 1 === positions.length) {
        hapticNotify('success')
        // Let the last word land in its slot first.
        setTimeout(onDone, reduced ? 0 : FLY_S * 1000 + 220)
      }
      else {
        hapticSelection()
      }
    }
    else {
      hapticNotify('error')
      setWrongOption(optionIdx)
      setWrongCount(n => n + 1)
    }
  }

  return (
    <div className={cn('flex w-full flex-1 flex-col', className)}>
      <div role="list" className="grid grid-cols-3 gap-2.5" aria-label={t('onboarding.seed.check', 'Words to check')}>
        {positions.map((position, idx) => {
          const word = filled[idx]
          const current = idx === step
          const landing = flight?.id === idx
          return (
            <div
              role="listitem"
              key={position}
              ref={(el) => {
                slotRefs.current[idx] = el
              }}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex h-14 flex-col items-center justify-center rounded-xl border-[1.5px] bg-ds-surface px-2 transition-colors duration-200',
                current ? 'border-ds-accent' : word ? 'border-transparent' : 'border-transparent',
              )}
            >
              <Caption level="1" className="tabular text-ds-text-secondary">
                #
                {position + 1}
              </Caption>
              {word && (
                // Hidden while its flying copy is on the way, so it never shows twice.
                <span className={cn('block max-w-full truncate', landing && 'opacity-0')}>
                  <Text weight="2" className="text-ds-text">{word}</Text>
                </span>
              )}
            </div>
          )
        })}
      </div>

      <Subheadline
        level="2"
        Component="p"
        className={cn('mt-5 min-h-6 text-center', wrongOption !== null ? 'text-ds-destructive' : 'text-ds-text-secondary')}
        aria-live="polite"
      >
        {isDone
          ? t('wallet.setup.confirmSeedPhrase.done')
          : wrongOption !== null
            ? t('onboarding.seed.wrong', { defaultValue: 'Not word #{{number}}. Check your note.', number: currentNumber })
            : t('wallet.setup.confirmSeedPhrase.prompt', { number: currentNumber })}
      </Subheadline>

      {/* Thumb zone: the grid sits at the bottom, like a keypad. */}
      <div className="mt-auto grid grid-cols-3 gap-2.5 pt-6">
        {options.map(({ word, idx }, optionIdx) => {
          const isUsed = positions.slice(0, step).includes(idx)
          const isWrong = wrongOption === optionIdx
          return (
            <m.div
              ref={(el: HTMLDivElement | null) => {
                optionRefs.current[optionIdx] = el
              }}
              // A new key per wrong tap replays the shake on the same word.
              key={isWrong ? `${idx}-${wrongCount}` : idx}
              animate={isWrong && !reduced ? { x: [0, -8, 8, -6, 6, -3, 0] } : { x: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <Chip
                Component="button"
                type="button"
                mode="elevated"
                disabled={isUsed || isDone}
                onClick={() => handlePick(optionIdx)}
                className={cn(
                  'h-12 w-full !rounded-xl !bg-ds-surface !px-1 !shadow-none border-[1.5px] outline-none transition-[opacity,border-color] duration-200 focus-visible:ring-2 focus-visible:ring-ds-accent disabled:opacity-40 active:opacity-70',
                  // BIP-39 words run to 8 letters: never ellipsize them.
                  '[&>*]:!overflow-visible [&>*]:!text-callout [&>*]:!text-ds-text',
                  isWrong ? '!bg-ds-danger-bg border-ds-destructive' : 'border-transparent',
                )}
              >
                {isUsed ? <Check aria-label={word} className="mx-auto size-5 text-ds-success" /> : word}
              </Chip>
            </m.div>
          )
        })}
      </div>

      {/* The picked word on its way from the grid to the slot (250 ms). */}
      <AnimatePresence>
        {flight && (
          <m.span
            key={flight.id}
            aria-hidden
            className="pointer-events-none fixed z-50 flex items-center justify-center text-ds-text"
            style={{ left: flight.from.left, top: flight.from.top, width: flight.from.width, height: flight.from.height }}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{
              x: flight.to.left - flight.from.left + (flight.to.width - flight.from.width) / 2,
              y: flight.to.top - flight.from.top + (flight.to.height - flight.from.height) / 2 + 8,
            }}
            exit={{ opacity: 0, transition: { duration: 0.06 } }}
            transition={{ duration: FLY_S, ease: [0.32, 0.72, 0, 1] }}
            onAnimationComplete={() => setFlight(f => (f?.id === flight.id ? null : f))}
          >
            <Text weight="2">{flight.word}</Text>
          </m.span>
        )}
      </AnimatePresence>
    </div>
  )
}
