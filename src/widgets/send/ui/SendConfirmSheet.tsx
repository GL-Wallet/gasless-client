import type { ConfirmValues, FeeView } from '@/features/wallet-actions/transfer'
import type { ReactNode } from 'react'
import { formatAmountInput, formatFee, numberToUnits, shortAddress, toUnits, unitsToAmount } from '@/features/wallet-actions/transfer'
import { SheetHeader, SheetOverlay } from '@/shared/ui/sheet'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Avatar, Button, Caption, Cell, LargeTitle, Modal, Section, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { useState } from 'react'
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

/**
 * Review before signing (skill flows.md "Confirm step", Walt sheet pattern):
 * a tall sheet (85 %) with a centred title and close, the token and a 44 pt
 * amount, then one card of 44 pt rows: To (short address; tap shows all 34
 * characters), network, fee in TRX, and the total in dollars with the token
 * breakdown under it. The fee's explanation is the card footer. The
 * MainButton says "Confirm and send 120 USDT" and spins once pressed.
 */
export function SendConfirmSheet({ open, onClose, values, fee, usdPrice, usdPerTrx, signingNotice, externalSignatures, fallbackButton }: SendConfirmSheetProps) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const [showFull, setShowFull] = useState(false)
  const feeNote = useFeeNote(fee, usdPerTrx)
  const amount = values ? formatAmountInput(values.amountText, lng) : ''
  const usd = values && usdPrice !== undefined ? formatUsd(Number(values.amountText) * usdPrice, lng) : undefined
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
      // Tall sheet (85 %): the form behind never competes with the review.
      className="!min-h-[min(85svh,720px)] !bg-ds-bg"
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setShowFull(false)
          onClose()
        }
      }}
      overlayComponent={<SheetOverlay />}
      header={<SheetHeader title={t('send.confirm.title', 'Review transfer')} closeLabel={t('send.close', 'Close')} />}
    >
      {values && (
        <div className="flex flex-col gap-6 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0">
          <div className="flex flex-col items-center gap-1 pt-4 text-center">
            <Avatar size={48} src={TOKENS[values.token].icon} alt="" className="mb-3" />
            <LargeTitle weight="1" className="tabular !text-amount-review text-ds-text">
              {`${amount} `}
              <span className="!text-amount-review-unit text-ds-text-tertiary">{values.token}</span>
            </LargeTitle>
            {usd && <Text className="tabular text-ds-text-secondary">{`≈ ${usd}`}</Text>}
          </div>

          <Section
            footer={feeNote.note && (
              <Section.Footer>
                <span className={feeNote.warning ? 'text-ds-warning' : undefined}>{feeNote.note}</span>
              </Section.Footer>
            )}
          >
            {[
              <Cell
                key="to"
                Component="button"
                type="button"
                className="w-full text-left"
                multiline={showFull}
                aria-expanded={showFull}
                onClick={() => setShowFull(v => !v)}
                subtitle={showFull ? <AddressText address={values.address} /> : undefined}
                after={showFull
                  ? undefined
                  : (
                      <Subheadline level="2" className="tabular text-ds-text-secondary">
                        {name ? `${name} · ${shortAddress(values.address)}` : shortAddress(values.address)}
                      </Subheadline>
                    )}
              >
                {t('send.confirm.to', 'To')}
              </Cell>,
              <Cell key="network" after={<Subheadline level="2" className="text-ds-text-secondary">{t('send.confirm.networkValue', 'TRON (TRC-20)')}</Subheadline>}>
                {t('send.confirm.network', 'Network')}
              </Cell>,
              <FeeCell key="fee" fee={fee} usdPerTrx={usdPerTrx} />,
              <Cell
                key="total"
                after={totalUsd !== undefined
                  ? (
                      <span className="tabular flex flex-col items-end">
                        <Text weight="2" className="whitespace-nowrap text-ds-text">
                          {`${values.token === 'TRX' ? '≤ ' : ''}${formatUsd(totalUsd, lng)}`}
                        </Text>
                        <Caption level="1" className="whitespace-nowrap text-ds-text-secondary">{breakdown}</Caption>
                      </span>
                    )
                  : <Text weight="2" className="tabular whitespace-nowrap text-ds-text">{breakdown}</Text>}
              >
                {t('send.confirm.total', 'Total')}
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
