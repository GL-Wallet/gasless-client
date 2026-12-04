import type { HTMLAttributes } from 'react'
import { cn } from '@/shared/lib/utils'
import { Subheadline, Text } from '@telegram-apps/telegram-ui'

/** Row geometry of the word card, shared with the hidden (spoiler) card. */
export function wordRowClass(i: number, rows: number) {
  return cn(
    'relative flex items-center gap-3 px-3.5',
    i < rows && 'border-r-[0.5px] border-ds-separator',
    // Hairline under every row but the last of each column, inset to the text.
    (i + 1) % rows !== 0 && 'after:absolute after:bottom-0 after:left-3.5 after:right-0 after:h-px after:origin-bottom after:scale-y-50 after:bg-ds-separator',
  )
}

export function wordGridStyle(count: number) {
  return { gridTemplateRows: `repeat(${Math.ceil(count / 2)}, 40px)` }
}

/**
 * A recovery phrase as one inset grouped card (12 pt radius): two columns of
 * 40 pt rows (1-6 left, 7-12 right, the way people write it down), hairline
 * separators, 15 pt tabular numbers and 17 pt semibold words. Read-only.
 */
export function WordGrid({ words, className, ...rest }: { words: string[] } & HTMLAttributes<HTMLDivElement>) {
  const rows = Math.ceil(words.length / 2)
  return (
    <div
      role="list"
      className={cn('grid grid-flow-col grid-cols-2 overflow-hidden rounded-xl bg-ds-surface', className)}
      style={wordGridStyle(words.length)}
      {...rest}
    >
      {words.map((word, i) => (
        // Position is the identity of a word in the phrase.
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} role="listitem" className={wordRowClass(i, rows)}>
          <Subheadline level="2" className="tabular w-5 shrink-0 text-right text-ds-text-secondary">{i + 1}</Subheadline>
          <Text weight="2" className="truncate text-ds-text">{word}</Text>
        </div>
      ))}
    </div>
  )
}
