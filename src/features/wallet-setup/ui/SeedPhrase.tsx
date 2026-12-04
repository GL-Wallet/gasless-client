import type { PropsWithClassname } from '@/shared/types/react'
import { cn } from '@/shared/lib/utils'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  seedPhrase: string[] | null
  onReveal?: () => void
}

/**
 * The words are not in the DOM until the user taps reveal: an overlay over
 * rendered text can be read through, selected, or picked up by screen readers
 * and page capture.
 */
export function SeedPhrase({
  seedPhrase,
  onReveal,
  className,
}: PropsWithClassname<Props>) {
  const [isRevealed, setIsRevealed] = useState(false)
  const { t } = useTranslation()

  if (!seedPhrase)
    return null

  const reveal = () => {
    setIsRevealed(true)
    onReveal?.()
  }

  if (!isRevealed) {
    return (
      <div className="relative grow w-full flex flex-col justify-center">
        <button
          type="button"
          onClick={reveal}
          className={cn(
            'w-full min-h-56 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-secondary/40 p-6 text-center',
            className,
          )}
        >
          <Eye className="size-8" />
          <span className="text-sm font-medium">
            {t('wallet.setup.seedPhrase.reveal.title')}
          </span>
          <span className="text-xs text-muted-foreground">
            {t('wallet.setup.seedPhrase.reveal.description')}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="relative grow w-full flex flex-col justify-center space-y-3">
      <ol
        className={cn(
          'grid grid-cols-3 gap-2 select-none',
          className,
        )}
      >
        {seedPhrase.map((word, i) => ({ word, n: i + 1 })).map(({ word, n }) => (
          <li
            className="text-base flex items-center gap-1 rounded-md border dark:border-neutral-700 dark:bg-secondary/20 px-2 h-12"
            key={n}
          >
            <span className="text-xs text-muted-foreground tabular-nums">
              {n}
              .
            </span>
            <span>{word}</span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => setIsRevealed(false)}
        className="self-center flex items-center gap-1 text-xs text-muted-foreground"
      >
        <EyeOff className="size-3.5" />
        {t('wallet.setup.seedPhrase.reveal.hide')}
      </button>
    </div>
  )
}
