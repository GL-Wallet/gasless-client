import type { PropsWithClassname } from '@/shared/types/react'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { shuffle } from '@/shared/utils/shuffle'
import { Button, Chip } from '@telegram-apps/telegram-ui'
import { Check } from 'lucide-react'
import { m } from 'motion/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { generateUniqueRandomNumbers } from '../helpers/generateUniqueRandomNumbers'

const WORDS_TO_CHECK = 3

interface Props {
  seedPhrase: string[]
  onConfirmed: () => void
  /** Called once, when the last word is right. */
  onDone?: () => void
}

/**
 * Asks for WORDS_TO_CHECK words by position ("Select word #3"), in ascending
 * order, from a shuffled grid. A wrong tap shows a hint and changes nothing.
 * The BottomButton "Confirm" unlocks when all are right.
 */
export function SeedPhraseConfirmation({
  className,
  seedPhrase,
  onConfirmed,
  onDone,
}: PropsWithClassname<Props>) {
  const { t } = useTranslation()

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

  const step = filled.length
  const isDone = step === positions.length
  const currentNumber = isDone ? null : positions[step] + 1

  const handlePick = (optionIdx: number) => {
    if (isDone)
      return
    const { word } = options[optionIdx]
    if (word === seedPhrase[positions[step]]) {
      setFilled(prev => [...prev, word])
      setWrongOption(null)
      if (step + 1 === positions.length) {
        hapticNotify('success')
        onDone?.()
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

  const confirmLabel = t('onboarding.seed.continue', 'Continue')
  // Done: the page moves on by itself; the button leaves with the grid.
  const isNative = useMainButton({ text: confirmLabel, onClick: onConfirmed, enabled: isDone, visible: !isDone })

  return (
    <div className={cn('flex w-full flex-col gap-4', className)}>
      {/* Done: the page shows the result; the words are not shown again. */}
      <ol className={cn('grid grid-cols-3 gap-2', isDone && 'hidden')} aria-label={t('onboarding.seed.check', 'Words to check')}>
        {positions.map((position, idx) => {
          const word = filled[idx]
          const current = idx === step
          return (
            <li
              key={position}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-2',
                word ? 'border-ds-success bg-ds-surface' : current ? 'border-ds-accent bg-ds-accent-tint' : 'border-transparent bg-ds-surface',
              )}
            >
              <span className="text-footnote text-ds-text-secondary">
                {t('wallet.setup.confirmSeedPhrase.slot', { number: position + 1 })}
              </span>
              <span className={cn('max-w-full truncate text-body font-semibold', word ? 'text-ds-text' : 'text-ds-text-secondary')}>
                {word ?? (current ? '?' : '…')}
              </span>
            </li>
          )
        })}
      </ol>

      <p
        // Done: the page title says it; the line stays for screen readers only.
        className={cn('min-h-6 text-center text-body', isDone && 'sr-only', wrongOption !== null ? 'text-ds-destructive' : isDone ? 'text-ds-success' : 'text-ds-text')}
        aria-live="polite"
      >
        {isDone
          ? t('wallet.setup.confirmSeedPhrase.done')
          : wrongOption !== null
            ? t('onboarding.seed.wrong', { defaultValue: 'Not word #{{number}}. Check your note.', number: currentNumber })
            : t('wallet.setup.confirmSeedPhrase.prompt', { number: currentNumber })}
      </p>

      {isDone
        ? null
        : (
            <div className="grid grid-cols-3 gap-2">
              {options.map(({ word, idx }, optionIdx) => {
                const isUsed = positions.slice(0, step).includes(idx)
                const isWrong = wrongOption === optionIdx
                return (
                  <m.div
                    // A new key per wrong tap replays the shake on the same word.
                    key={isWrong ? `${idx}-${wrongCount}` : idx}
                    animate={isWrong ? { x: [0, -6, 5, -3, 0] } : { x: 0 }}
                    transition={{ duration: 0.32, ease: 'easeOut' }}
                  >
                    <Chip
                      Component="button"
                      type="button"
                      mode="elevated"
                      disabled={isUsed || isDone}
                      onClick={() => handlePick(optionIdx)}
                      className={cn(
                        'h-11 w-full !rounded-xl !bg-ds-surface !px-1 border-[1.5px] outline-none focus-visible:ring-2 focus-visible:ring-ds-accent disabled:opacity-40 active:opacity-70',
                        // BIP-39 words run to 8 letters: never ellipsize them.
                        '[&>*]:!overflow-visible [&>*]:!text-callout [&>*]:!text-ds-text',
                        isWrong ? '!bg-ds-destructive/10 border-ds-destructive' : 'border-transparent',
                      )}
                    >
                      {isUsed ? <Check aria-label={word} className="mx-auto size-5 text-ds-success" /> : word}
                    </Chip>
                  </m.div>
                )
              })}
            </div>
          )}

      {!isNative && !isDone && (
        <Button mode="filled" size="l" stretched className="!flex-none" disabled={!isDone} onClick={onConfirmed}>
          {confirmLabel}
        </Button>
      )}
    </div>
  )
}
