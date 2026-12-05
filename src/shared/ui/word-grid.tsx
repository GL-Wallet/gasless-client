import type { HTMLAttributes } from 'react'
import { Subheadline, Text } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'

/** Row height of the word cards. */
const ROW = 48

/** Height of the word cards, shared with the hidden (spoiler) block so revealing moves nothing. */
export function wordGridHeight(count: number) {
  return Math.ceil(count / 2) * ROW
}

/**
 * A recovery phrase as two inset grouped columns (Walt's grouped lists):
 * 1-6 on the left, 7-12 on the right (the way people write it down), each
 * its own 20 pt-radius card, a 12 pt gutter between them, 48 pt rows with
 * hairlines inset to the text, 15 pt tabular numbers in the hint colour and
 * 17 pt semibold words. Read-only.
 */
export function WordGrid({ words, className, ...rest }: { words: string[] } & HTMLAttributes<HTMLDivElement>) {
  const rows = Math.ceil(words.length / 2)
  const columns = [words.slice(0, rows), words.slice(rows)]
  return (
    <div role="list" className={cn('grid grid-cols-2 gap-3', className)} {...rest}>
      {columns.map((column, c) => (
        // eslint-disable-next-line react/no-array-index-key -- two fixed columns
        <div key={c} role="presentation" className="overflow-hidden rounded-card bg-ds-surface">
          {column.map((word, r) => {
            const n = c * rows + r + 1
            return (
              <div
                // Position is the identity of a word in the phrase.
                key={n}
                role="listitem"
                className={cn(
                  'relative flex h-12 items-center gap-3 px-4',
                  r < column.length - 1 && 'after:absolute after:bottom-0 after:left-4 after:right-0 after:h-px after:origin-bottom after:scale-y-50 after:bg-ds-separator',
                )}
              >
                <Subheadline level="1" className="tabular w-5 shrink-0 text-right text-ds-text-secondary">{n}</Subheadline>
                <Text weight="2" className="truncate text-ds-text">{word}</Text>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
