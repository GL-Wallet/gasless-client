import type { ConfirmValues, FeeView } from '@/features/wallet-actions/transfer'
import type { ReactNode } from 'react'
import { formatAmountInput, formatFee, numberToUnits, toUnits, unitsToAmount } from '@/features/wallet-actions/transfer'
import { SheetHeader, SheetOverlay } from '@/shared/ui/sheet'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Avatar, Button, Caption, Cell, LargeTitle, Modal, Section, Text } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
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
  /** In-page confirm button, only when the native MainButton is not available. */
  fallbackButton?: { text: string, onClick: () => void, loading: boolean, disabled: boolean }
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
 * is the card footer. The MainButton says "Confirm and send 120 USDT"; once
 * pressed it dims its label and spins (no double tap).
 */
export function SendConfirmSheet({ open, onClose, values, fee, usdPrice, usdPerTrx, signingNotice, externalSignatures, fallbackButton }: SendConfirmSheetProps) {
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
    <Modal
      // Hugs its content (header, hero, four rows, CTA): no void under the Total row.
      className="!bg-ds-bg"
      open={open}
      onOpenChange={(o) => {
        if (!o)
          onClose()
      }}
      overlayComponent={<SheetOverlay />}
      header={<SheetHeader title={t('send.confirm.title', 'Review transfer')} closeLabel={t('send.close', 'Close')} />}
    >
      {values && (
        <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0">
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
              // The full address where people cross-check it (Walt shows all of it):
              // two lines of 15 pt mono, the name above when there is one.
              <Cell
                key="to"
                multiline
                className="!items-start !py-2.5"
                after={(
                  <span className="flex max-w-[13.5rem] flex-col items-end gap-0.5 text-right">
                    {name && <Text weight="2" className="text-ds-text">{name}</Text>}
                    <AddressText address={values.address} className="text-right" />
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

          {fallbackButton && (
            <Button
              mode="filled"
              size="l"
              stretched
              loading={fallbackButton.loading}
              disabled={fallbackButton.disabled}
              onClick={fallbackButton.onClick}
            >
              {fallbackButton.text}
            </Button>
          )}
        </div>
      )}
    </Modal>
  )
}
