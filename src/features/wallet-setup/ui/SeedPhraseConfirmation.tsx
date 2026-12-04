import type { PropsWithClassname } from '@/shared/types/react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { shuffle } from '@/shared/utils/shuffle'
import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { generateUniqueRandomNumbers } from '../helpers/generateUniqueRandomNumbers'

const WORDS_TO_CHECK = 3

interface Props {
  seedPhrase: string[]
  onConfirmed: () => void
}

/**
 * Asks for WORDS_TO_CHECK words by position ("Select word #3"), in ascending
 * order, from a shuffled grid. A wrong tap shows a hint and changes nothing.
 */
export function SeedPhraseConfirmation({
  className,
  seedPhrase,
  onConfirmed,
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
    }
    else {
      setWrongOption(optionIdx)
    }
  }

  return (
    <div
      className={cn('grow w-full flex flex-col justify-between space-y-4', className)}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {positions.map((position, idx) => {
            const word = filled[idx]
            return (
              <div
                key={position}
                className={cn(
                  'flex flex-col items-center justify-center rounded-md border px-2 py-2 h-16',
                  {
                    'border-green-600': !!word,
                    'border-dashed border-primary': idx === step,
                  },
                )}
              >
                <span className="text-xs text-muted-foreground">
                  {t('wallet.setup.confirmSeedPhrase.slot', {
                    number: position + 1,
                  })}
                </span>
                <span className="font-medium">{word ?? '—'}</span>
              </div>
            )
          })}
        </div>

        <p
          className={cn('text-center text-sm min-h-10', {
            'text-destructive': wrongOption !== null,
            'text-green-600': isDone,
          })}
          aria-live="polite"
        >
          {isDone
            ? t('wallet.setup.confirmSeedPhrase.done')
            : wrongOption !== null
              ? t('wallet.setup.confirmSeedPhrase.wrong', {
                  number: currentNumber,
                })
              : t('wallet.setup.confirmSeedPhrase.prompt', {
                  number: currentNumber,
                })}
        </p>

        <div className="grid grid-cols-3 gap-2">
          {options.map(({ word, idx }, optionIdx) => {
            const isUsed
              = positions.slice(0, step).includes(idx)
            return (
              <button
                type="button"
                key={idx}
                disabled={isUsed || isDone}
                onClick={() => handlePick(optionIdx)}
                className={cn(
                  'text-base h-12 rounded-md border dark:border-neutral-700 dark:bg-secondary/20 px-1 disabled:opacity-40',
                  {
                    'border-destructive dark:border-destructive':
                      wrongOption === optionIdx,
                  },
                )}
              >
                {isUsed ? <Check className="size-4 mx-auto" /> : word}
              </button>
            )
          })}
        </div>
      </div>

      <Button className="w-full" disabled={!isDone} onClick={onConfirmed}>
        {t('wallet.setup.confirmSeedPhrase.confirm')}
      </Button>
    </div>
  )
}
