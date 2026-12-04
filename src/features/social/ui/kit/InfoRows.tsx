import type { ReactNode } from 'react'
import { InsetSection } from '@/shared/ui/walt'
import { Cell } from '@telegram-apps/telegram-ui'

export interface InfoRow {
  key: string
  label: ReactNode
  value: ReactNode
  /** Makes the row tappable (copy, open in explorer). */
  onClick?: () => void
}

/** Walt info card (ref-16): hint label left, value right in text colour, one inset card. */
export function InfoRows({ rows, header, footer }: { rows: (InfoRow | false | null | undefined)[], header?: string, footer?: ReactNode }) {
  return (
    <InsetSection header={header} footer={footer}>
      {rows.filter((r): r is InfoRow => !!r).map(r => (
        <Cell key={r.key} onClick={r.onClick} after={<span className="tabular text-right text-ds-text">{r.value}</span>}>
          <span className="text-ds-text-secondary">{r.label}</span>
        </Cell>
      ))}
    </InsetSection>
  )
}
