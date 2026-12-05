import type { BatchTypesDto } from '@/shared/api/batch'
import { Cell, Placeholder, Section, Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { shortAddress } from '@/shared/lib/contacts'
import { cn } from '@/shared/lib/utils'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'
import { formatToken } from '@/widgets/wallet-home'
import { batchTxStatusLook } from './BatchRow'

interface BatchTxListProps {
  data: BatchTypesDto.BatchTxDto[]
  withStatus?: boolean
  /** Section header, e.g. "Recipients · 12". */
  header?: string
}

/** Transfers of a batch: identity avatar, short address, amount, and the status word when known. */
export function BatchTxList({ data, withStatus = true, header }: BatchTxListProps) {
  const { t } = useTranslation()

  return (
    <Section header={header ? <Section.Header className="[&_*]:!normal-case">{header}</Section.Header> : undefined}>
      {data.length > 0
        ? data.map((tx, index) => <BatchTxListItem tx={tx} withStatus={withStatus} key={tx.id ?? index} />)
        : (
            <Placeholder
              className="!py-6"
              description={<span className="text-ds-text-secondary">{t('payroll.detail.empty', 'No transfers here.')}</span>}
            />
          )}
    </Section>
  )
}

interface TxListItemProps {
  tx: BatchTypesDto.BatchTxDto
  withStatus: boolean
}

export function BatchTxListItem({ tx, withStatus }: TxListItemProps) {
  const { t, i18n } = useTranslation()
  const look = batchTxStatusLook(tx.status, t)
  const showStatus = withStatus && !!tx.status
  return (
    <Cell
      before={<IdentityAvatar address={tx.address} />}
      subtitle={showStatus
        ? (
            <span className={cn('inline-flex items-center gap-1', look.text)}>
              <look.Icon className="size-3.5" aria-hidden />
              {look.label}
            </span>
          )
        : undefined}
      after={<Text className="tabular whitespace-nowrap text-ds-text">{formatToken(tx.amount, AVAILABLE_TOKENS.USDT, i18n.language)}</Text>}
    >
      <span className="tabular" title={tx.address}>{shortAddress(tx.address)}</span>
    </Cell>
  )
}
