import type { ConfirmValues, FeeView } from '@/features/wallet-actions/transfer'
import type { ReactNode } from 'react'
import { formatAmountInput, formatFee, numberToUnits, shortAddress, toUnits, unitsToAmount } from '@/features/wallet-actions/transfer'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { SheetHeader, SheetOverlay } from '@/shared/ui/sheet'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Cell, IconButton, LargeTitle, Modal, Section, Text } from '@telegram-apps/telegram-ui'
import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeeCell, useFeeNote } from './FeeRow'
import { AddressText, ContactAvatar } from './RecipientIdentity'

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
 * a content-height sheet with a centred title and close, the amount, then one
 * card of 44 pt rows: recipient (short address; tap shows all 34 characters,
 * copy is one tap), network, fee in TRX, total. The fee's explanation is the
 * card footer. The MainButton says "Confirm and send 120 USDT".
 */
export function SendConfirmSheet({ open, onClose, values, fee, usdPrice, usdPerTrx, signingNotice, externalSignatures, fallbackButton }: SendConfirmSheetProps) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const [showFull, setShowFull] = useState(false)
  const { copy } = useCopyToClipboard()
  const feeNote = useFeeNote(fee, usdPerTrx)
  const amount = values ? formatAmountInput(values.amountText, lng) : ''
  const usd = values && usdPrice !== undefined ? formatUsd(Number(values.amountText) * usdPrice, lng) : undefined
  const name = values?.label || (values?.username ? `@${values.username}` : undefined)
  const feeTrx = values?.fee !== undefined ? formatFee(values.fee) : undefined

  return (
    <Modal
      className="!bg-ds-bg"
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
        <div className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0">
          <div className="flex flex-col items-center pb-1 text-center">
            <LargeTitle weight="1" className="tabular text-ds-text">
              {`${amount} `}
              <span className="text-ds-text-tertiary">{values.token}</span>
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
                // A div with a button role: the copy IconButton sits inside it.
                Component="div"
                role="button"
                tabIndex={0}
                className="w-full text-left"
                multiline={showFull}
                aria-expanded={showFull}
                onClick={() => setShowFull(v => !v)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    setShowFull(v => !v)
                  }
                }}
                before={<ContactAvatar address={values.address} label={name} size={28} />}
                subtitle={showFull ? <AddressText address={values.address} /> : undefined}
                after={(
                  <span className="flex items-center gap-1">
                    {!showFull && (
                      <Text className="tabular text-ds-text-secondary">{shortAddress(values.address)}</Text>
                    )}
                    <IconButton
                      mode="plain"
                      size="s"
                      className="!-my-2 !flex !size-11 items-center justify-center"
                      aria-label={t('send.copyAddress', 'Copy address')}
                      onClick={(e) => {
                        e.stopPropagation()
                        copy(values.address)
                      }}
                    >
                      <Copy className="size-[18px] text-ds-link" aria-hidden />
                    </IconButton>
                  </span>
                )}
              >
                {name ?? t('send.confirm.to', 'To')}
              </Cell>,
              <Cell key="network" after={<Text className="text-ds-text">{t('send.confirm.networkValue', 'TRON (TRC-20)')}</Text>}>
                {t('send.confirm.network', 'Network')}
              </Cell>,
              <FeeCell key="fee" fee={fee} usdPerTrx={usdPerTrx} />,
              <Cell
                key="total"
                after={(
                  <Text weight="2" className="tabular whitespace-nowrap text-ds-text">
                    {values.token === 'TRX' && values.fee !== undefined
                      ? `≤ ${formatAmountInput(unitsToAmount(toUnits(values.amountText) + numberToUnits(values.fee)), lng)} TRX`
                      : feeTrx
                        ? t('send.confirm.totalPlusFee', { defaultValue: '{{amount}} {{token}} + {{fee}} TRX', amount, token: values.token, fee: feeTrx })
                        : `${amount} ${values.token}`}
                  </Text>
                )}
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
