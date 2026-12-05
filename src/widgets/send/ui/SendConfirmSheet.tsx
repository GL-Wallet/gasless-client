import type { ReactNode } from 'react'
import type { ConfirmValues, FeeView } from '@/features/wallet-actions/transfer'
import type { SheetAction } from '@/shared/ui/floating-sheet'
import { Avatar, Caption, Cell, LargeTitle, Section, Tappable, Text } from '@telegram-apps/telegram-ui'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatAmountInput, formatFee, numberToUnits, toUnits, unitsToAmount } from '@/features/wallet-actions/transfer'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { FeeCell, useFeeNote } from './FeeRow'
import { AddressText } from './RecipientIdentity'

export interface SendConfirmSheetProps {
  open: boolean
  onClose: () => void
  values?: ConfirmValues
  fee: FeeView
  usdPrice?: number
  usdPerTrx?: number
  /**
   * External wallets (own-wallet slice): what the wallet will ask, e.g.
   * <InlineStatus>You will sign 2 transactions in TronLink…</InlineStatus>.
   * Use `externalSignatures` for the standard notice.
   */
  signingNotice?: ReactNode
  /** Number of signatures an external wallet will ask for (v2 quote `signaturesRequired`). */
  externalSignatures?: number
  /** "Confirm and send 120 USDT": the 56 pt pill pinned inside the sheet. */
  action?: SheetAction | null
}

/**
 * The recipient on one line: first 4 and last 4 characters in the label colour
 * and semibold, a middle ellipsis. Tap to expand the full address (chunked, so
 * it can be cross-checked) and copy it; tap again to fold it.
 */
function ToAddress({ address }: { address: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { copy, isCopied } = useCopyToClipboard()
  return (
    <Tappable
      Component="button"
      type="button"
      aria-expanded={open}
      aria-label={open ? address : t('send.confirm.showAddress', { defaultValue: 'Address {{address}}. Show and copy', address })}
      onClick={() => {
        if (!open)
          copy(address)
        setOpen(!open)
      }}
      // Tappable, so it carries the 44 pt floor; the negative margin keeps the row's visual
      // rhythm (the row is not taller than its neighbours).
      className="-m-1 flex min-h-11 items-center gap-1.5 rounded-badge p-1 text-right"
      data-testid="confirm-to-address"
    >
      {open
        ? <AddressText address={address} className="text-right" />
        : (
            <Text className="tabular whitespace-nowrap">
              <Text weight="2" Component="span" className="text-ds-text">{address.slice(0, 4)}</Text>
              <span className="text-ds-text-secondary">…</span>
              <Text weight="2" Component="span" className="text-ds-text">{address.slice(-4)}</Text>
            </Text>
          )}
      {isCopied
        ? <Check aria-hidden className="size-4 shrink-0 text-ds-success" />
        : <Copy aria-hidden className="size-4 shrink-0 text-ds-text-secondary" />}
    </Tappable>
  )
}

/** Row labels are secondary; the values carry the label colour (iOS grouped rows). */
function Label({ children }: { children: ReactNode }) {
  return <Text className="text-ds-text-secondary">{children}</Text>
}

/**
 * Review before signing (skill flows.md "Confirm step", Walt sheet pattern):
 * a content-height sheet with a centred title and close, the token and a 40 pt
 * amount, then one card of 44 pt rows (secondary labels, values in the label
 * colour): To (the full address on two lines), network, fee in TRX, and the
 * total as "≈ $26.37" with the token breakdown under it. The fee's explanation
 * is the card footer. The in-sheet pill says "Confirm and send 120 USDT"; once
 * pressed it spins (no double tap, U6 relabel guard).
 */
export function SendConfirmSheet({ open, onClose, values, fee, usdPrice, usdPerTrx, signingNotice, externalSignatures, action }: SendConfirmSheetProps) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const feeNote = useFeeNote(fee, usdPerTrx)
  const amount = values ? formatAmountInput(values.amountText, lng) : ''
  const name = values?.label || (values?.username ? `@${values.username}` : undefined)
  const feeTrx = values?.fee !== undefined ? formatFee(values.fee) : undefined

  // The total in one currency (fiat), with the two-token breakdown under it.
  const amountNum = values ? Number(values.amountText) : 0
  const totalUsd = values && values.fee !== undefined && usdPerTrx !== undefined
    ? values.token === 'TRX'
      ? (amountNum + values.fee) * usdPerTrx
      : usdPrice !== undefined ? amountNum * usdPrice + values.fee * usdPerTrx : undefined
    : undefined
  const breakdown = values
    ? values.token === 'TRX' && values.fee !== undefined
      ? `≤ ${formatAmountInput(unitsToAmount(toUnits(values.amountText) + numberToUnits(values.fee)), lng)} TRX`
      : feeTrx
        ? t('send.confirm.totalPlusFee', { defaultValue: '{{amount}} {{token}} + {{fee}} TRX', amount, token: values.token, fee: feeTrx })
        : `${amount} ${values.token}`
    : ''

  return (
    <FloatingSheet
      // Hugs its content (header, hero, four rows, CTA): no void under the Total row.
      className="!bg-ds-bg"
      open={open}
      onOpenChange={(o) => {
        if (!o)
          onClose()
      }}
      title={t('send.confirm.title', 'Review transfer')}
      closeLabel={t('send.close', 'Close')}
      actions={{ primary: action }}
    >
      {values && (
        <div className="flex flex-col gap-5 px-4 pb-2 [&>section]:!m-0">
          <div className="flex flex-col items-center gap-3 pt-1 text-center">
            <Avatar size={40} src={TOKENS[values.token].icon} alt="" />
            <LargeTitle weight="1" className="tabular !text-amount-m text-ds-text">
              {`${amount} `}
              <span className="!text-amount-unit-s text-ds-text-tertiary">{values.token}</span>
            </LargeTitle>
          </div>

          <Section
            className="[&_.tgui-cell]:!min-h-11"
            footer={feeNote.note && (
              <Section.Footer>
                <span className={feeNote.warning ? 'text-ds-warning' : undefined}>{feeNote.note}</span>
              </Section.Footer>
            )}
          >
            {[
              // Owner: one line, system font, first and last 4 bold with a middle
              // ellipsis; tap expands the full address (and copies it).
              <Cell
                key="to"
                multiline
                className="!items-start !py-2.5"
                after={(
                  <span className="flex max-w-[13.5rem] flex-col items-end gap-0.5 text-right">
                    {name && <Text weight="2" className="text-ds-text">{name}</Text>}
                    <ToAddress address={values.address} />
                  </span>
                )}
              >
                <Label>{t('send.confirm.to', 'To')}</Label>
              </Cell>,
              <Cell key="network" after={<Text className="text-ds-text">{t('send.confirm.networkValue', 'TRON (TRC-20)')}</Text>}>
                <Label>{t('send.confirm.network', 'Network')}</Label>
              </Cell>,
              <FeeCell key="fee" fee={fee} usdPerTrx={usdPerTrx} label={<Label>{t('send.fee.label', 'Network fee')}</Label>} />,
              <Cell
                key="total"
                after={totalUsd !== undefined
                  ? (
                      <span className="tabular flex flex-col items-end">
                        {/* "≈ $26.37": a value, not a charge in dollars. */}
                        <Text weight="2" className="whitespace-nowrap text-ds-text">
                          {`${values.token === 'TRX' ? '≤' : '≈'} ${formatUsd(totalUsd, lng)}`}
                        </Text>
                        <Caption level="1" className="whitespace-nowrap text-ds-text-secondary">{breakdown}</Caption>
                      </span>
                    )
                  : <Text weight="2" className="tabular whitespace-nowrap text-ds-text">{breakdown}</Text>}
              >
                <Label>{t('send.confirm.total', 'Total')}</Label>
              </Cell>,
            ]}
          </Section>

          {signingNotice ?? (externalSignatures && externalSignatures > 1
            ? (
                <InlineStatus tone="info" title={t('send.confirm.signCount', { defaultValue: 'You will sign {{count}} transactions', count: externalSignatures })}>
                  {t('send.confirm.signCountHint', 'Your wallet asks twice: first the fee, then the payment.')}
                </InlineStatus>
              )
            : null)}

        </div>
      )}
    </FloatingSheet>
  )
}
