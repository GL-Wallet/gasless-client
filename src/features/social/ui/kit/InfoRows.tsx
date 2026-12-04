import type { ReactNode } from 'react'
import { Cell, Section } from '@telegram-apps/telegram-ui'

export interface InfoRow {
  key: string
  label: ReactNode
  value: ReactNode
}

/** Walt info rows: secondary label left, value right, in one inset card. */
export function InfoRows({ rows, header, footer }: { rows: (InfoRow | false | null | undefined)[], header?: string, footer?: ReactNode }) {
  return (
    <Section
      className="[&>div]:!rounded-2xl"
      header={header ? <Section.Header className="[&_*]:!normal-case">{header}</Section.Header> : undefined}
      footer={footer ? <Section.Footer><span className="text-ds-text-secondary">{footer}</span></Section.Footer> : undefined}
    >
      {rows.filter((r): r is InfoRow => !!r).map(r => (
        <Cell key={r.key} after={<span className="tabular text-right text-ds-text">{r.value}</span>}>
          <span className="text-ds-text-secondary">{r.label}</span>
        </Cell>
      ))}
    </Section>
  )
}
