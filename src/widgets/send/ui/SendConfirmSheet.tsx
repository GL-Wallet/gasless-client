import type { ConfirmValues, FeeView } from '@/features/wallet-actions/transfer'
import type { ReactNode } from 'react'
import { formatAmountInput, formatFee, numberToUnits, shortAddress, toUnits, unitsToAmount } from '@/features/wallet-actions/transfer'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Button, Cell, Headline, LargeTitle, Modal, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { useTranslation } from 'react-i18next'
import { FeeCell } from './FeeRow'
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
 * Review before signing (skill flows.md "Confirm step"): amount as the hero,
 * the recipient with the full address to compare, the network, the fee in TRX
 * and the total. The MainButton says "Send 120 USDT", then passcode/biometry.
 */
export function SendConfirmSheet({ open, onClose, values, fee, usdPrice, usdPerTrx, signingNotice, externalSignatures, fallbackButton }: SendConfirmSheetProps) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const amount = values ? formatAmountInput(values.amountText, lng) : ''
  const usd = values && usdPrice !== undefined ? formatUsd(Number(values.amountText) * usdPrice, lng) : undefined
  const name = values?.label || (values?.username ? `@${values.username}` : undefined)
  const feeTrx = values?.fee !== undefined ? formatFee(values.fee) : undefined

  return (
    <Modal
      className="!bg-ds-bg"
      open={open}
      onOpenChange={o => !o && onClose()}
      // TGUI drops the header text on Android, so the title lives in the content
      // (same on both platforms) and stays the dialog's accessible name.
      header={<Modal.Header />}
    >
      {values && (
        <div className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1 [&>section]:!m-0">
          <Drawer.Title asChild>
            <Headline weight="2" className="m-0 text-center text-ds-text">{t('send.confirm.title', 'Review transfer')}</Headline>
          </Drawer.Title>
          <div className="flex flex-col items-center gap-1 pb-2 text-center">
            <img src={TOKENS[values.token].icon} alt="" className="mb-2 size-12 rounded-full" />
            <LargeTitle weight="1" className="tabular tracking-[-0.02em] text-ds-text">
              {`${amount} `}
              <span className="text-ds-text-secondary">{values.token}</span>
            </LargeTitle>
            {usd && <Subheadline className="tabular text-ds-text-secondary">{`≈ ${usd}`}</Subheadline>}
          </div>

          <Section>
            {[
              <Cell
                key="to"
                multiline
                before={<ContactAvatar address={values.address} label={name} />}
                subhead={<span className="text-ds-text-secondary">{t('send.confirm.to', 'To')}</span>}
                subtitle={<AddressText address={values.address} />}
              >
                {name ?? shortAddress(values.address)}
              </Cell>,
              <Cell key="network" after={<span className="text-ds-text">{t('send.confirm.networkValue', 'TRON (TRC-20)')}</span>}>
                {t('send.confirm.network', 'Network')}
              </Cell>,
              <FeeCell key="fee" fee={fee} usdPerTrx={usdPerTrx} />,
              <Cell
                key="total"
                after={(
                  <span className="tabular text-body font-semibold text-ds-text">
                    {values.token === 'TRX' && values.fee !== undefined
                      ? `≤ ${formatAmountInput(unitsToAmount(toUnits(values.amountText) + numberToUnits(values.fee)), lng)} TRX`
                      : feeTrx
                        ? t('send.confirm.totalPlusFee', { defaultValue: '{{amount}} {{token}} + {{fee}} TRX', amount, token: values.token, fee: feeTrx })
                        : `${amount} ${values.token}`}
                  </span>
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
