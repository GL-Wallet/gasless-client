import type { PropsWithClassname } from '@/shared/types/react'
import { useReducedMotion } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { shuffle } from '@/shared/utils/shuffle'
import { Caption, Chip, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m, useAnimate } from 'motion/react'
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
 * shakes the chip and the open slot (300 ms, error haptic), stays red for
 * 900 ms and changes nothing. All right: `onDone`.
 *
 * Layout (Walt keypad rhythm): everything sits in the thumb zone at the
 * bottom: three 64 pt slots, the prompt, then 24 pt lower the word grid
 * (48 pt chips, 12 pt radius, 8 pt gaps). Placed words stay in the grid at
 * 30%, so they read as used, not as holes.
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
  const [, animate] = useAnimate()
  const shake = (el: Element | null | undefined) => {
    if (el && !reduced)
      void animate(el, { x: [0, -8, 8, -8, 8, -4, 0] }, { duration: 0.4, ease: 'easeOut' })
  }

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
      shake(optionRefs.current[optionIdx])
      shake(slotRefs.current[step])
    }
  }

  return (
    <div className={cn('flex w-full flex-1 flex-col', className)}>
      <div role="list" className="grid grid-cols-3 gap-2" aria-label={t('onboarding.seed.check', 'Words to check')}>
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
              // kit-exception: the word-check slots, not list rows; the ring marks the slot being filled
              className={cn(
                'flex h-14 flex-col items-center justify-center rounded-input border-2 bg-ds-surface px-2 transition-[border-color,box-shadow] duration-200',
                current
                  ? (wrongOption !== null ? 'border-ds-destructive' : 'border-ds-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--ds-accent)_18%,transparent),0_0_16px_color-mix(in_srgb,var(--ds-accent)_25%,transparent)]')
                  : 'border-transparent',
              )}
            >
              <Caption level="2" className="tabular !text-[11px] !leading-[13px] text-ds-text-secondary">
                #
                {position + 1}
              </Caption>
              {/* The word line is always there (an empty line until filled), so the slot never jumps. */}
              <span className={cn('block min-h-[22px] max-w-full truncate', landing && 'opacity-0')}>
                {word && <Text weight="2" className="!text-[17px] text-ds-text">{word}</Text>}
              </span>
            </div>
          )
        })}
      </div>

      <Subheadline
        level="2"
        Component="p"
        className={cn('mt-3 min-h-6 text-center', wrongOption !== null ? 'text-ds-destructive' : 'text-ds-text-secondary')}
        aria-live="polite"
      >
        {/* The focused slot already says which word: the prompt stays for screen
            readers only, and the line shows the error when there is one. */}
        {isDone
          ? t('wallet.setup.confirmSeedPhrase.done')
          : wrongOption !== null
            ? t('onboarding.seed.wrong', { defaultValue: 'Not word #{{number}}. Check your note.', number: currentNumber })
            : <span className="sr-only">{t('wallet.setup.confirmSeedPhrase.prompt', { number: currentNumber })}</span>}
      </Subheadline>

      {/* Thumb zone: the grid sits at the bottom, like a keypad. */}
      <div className="min-h-6 flex-1" />
      <div className="grid grid-cols-3 gap-2">
        {options.map(({ word, idx }, optionIdx) => {
          const isUsed = positions.slice(0, step).includes(idx)
          const isWrong = wrongOption === optionIdx
          return (
            <m.div
              ref={(el: HTMLDivElement | null) => {
                optionRefs.current[optionIdx] = el
              }}
              key={idx}
            >
              <Chip
                Component="button"
                type="button"
                mode="elevated"
                disabled={isUsed || isDone}
                onClick={() => handlePick(optionIdx)}
                className={cn(
                  'h-11 w-full !rounded-pill !bg-ds-surface !px-1 !shadow-none border outline-none transition-[opacity,border-color,background-color] duration-300 focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70',
                  // A used word leaves a dashed ghost where it was (it flew to its slot).
                  isUsed && '!border-dashed !border-ds-text-secondary !bg-transparent opacity-35',
                  // BIP-39 words run to 8 letters: never ellipsize them. A used
                  // word's label goes (it flew to its slot): an empty ghost.
                  '[&>*]:!overflow-visible [&>*]:!text-callout',
                  isUsed ? '[&>*]:!text-transparent' : '[&>*]:!text-ds-text',
                  // Light: a hairline lifts the chip off the white page (Walt's light pattern).
                  isWrong ? '!bg-ds-danger-bg !border-ds-destructive' : 'border-ds-separator dark:border-transparent',
                )}
              >
                {word}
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
