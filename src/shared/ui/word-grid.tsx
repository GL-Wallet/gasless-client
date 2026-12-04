import type { HTMLAttributes } from 'react'
import { cn } from '@/shared/lib/utils'
import { Subheadline, Text } from '@telegram-apps/telegram-ui'

/** Row height of the word cards. */
const ROW = 40

/** Height of the word cards, shared with the hidden (spoiler) block so revealing moves nothing. */
export function wordGridHeight(count: number) {
  return Math.ceil(count / 2) * ROW
}

/**
 * A recovery phrase as two inset grouped columns (Walt's grouped lists):
 * 1-6 on the left, 7-12 on the right (the way people write it down), each
 * its own 12 pt-radius card, a 12 pt gutter between them, 40 pt rows with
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
        <div key={c} role="presentation" className="overflow-hidden rounded-xl bg-ds-surface">
          {column.map((word, r) => {
            const n = c * rows + r + 1
            return (
              <div
                // Position is the identity of a word in the phrase.
                key={n}
                role="listitem"
                className={cn(
                  'relative flex h-10 items-center gap-3 px-3.5',
                  r < column.length - 1 && 'after:absolute after:bottom-0 after:left-3.5 after:right-0 after:h-px after:origin-bottom after:scale-y-50 after:bg-ds-separator',
                )}
              >
                <Subheadline level="2" className="tabular w-5 shrink-0 text-right text-ds-text-secondary">{n}</Subheadline>
                <Text weight="2" className="truncate text-ds-text">{word}</Text>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
