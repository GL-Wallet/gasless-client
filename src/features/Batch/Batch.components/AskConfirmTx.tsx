import { useWallet } from '@/entities/wallet'
import { createDialogPromiser } from '@/shared/lib/dialog-promise'
import { useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { SheetDescription } from '@/shared/ui/floating-sheet'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { SheetTitle } from '@/shared/ui/modal-header'
import { AmountDisplay, InsetSection, KeyValueCell } from '@/shared/ui/walt'
import { Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { useCreateBatchStore } from '../Batch.stores/store'

/** TRX per transfer on top of the relay fee (same constant as CreateBatch). */
const BANDWIDTH_PER_TX = 0.35

/**
 * Last step before signing (Walt confirm pattern): the total as the hero, then
 * recipients, fee and wallet as key/value rows, then "Sign and send" and Cancel
 * as the sheet's own pills. Rendered in the app's dialog host (a FloatingSheet).
 * Read-only: the numbers come from the batch store; closing the sheet rejects.
 */
export const AskConfirmTx = createDialogPromiser({
  Component({ resolve, reject }) {
    const { t, i18n } = useTranslation()
    const wallet = useWallet()
    const txs = useCreateBatchStore(s => s.rawTransactions)
    const estimated = useCreateBatchStore(s => s.totalEstimatedFee)
    const total = txs.reduce((sum, tx) => sum + tx.amount, 0)
    const fee = estimated + txs.length * BANDWIDTH_PER_TX
    const num = (n: number, max = 6) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: max }).format(n)

    useMainButton({ text: t('payroll.sign.button', 'Sign and send'), onClick: () => resolve(), haptic: 'medium' })
    useSecondaryButton({ text: t('payroll.sign.cancel', 'Cancel'), onClick: reject })

    return (
      <div className="flex flex-col gap-4 px-4 pb-2" data-testid="batch-sign-sheet">
        <div className="flex flex-col items-center text-center">
          <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>
            <Sticker name={STICKER_FOR.payrollIntro} size={64} />
          </m.div>
          <SheetTitle>
            <Title level="3" weight="2" Component="span" className="mt-2 block text-ds-text">{t('payroll.sign.title', 'Sign the batch?')}</Title>
          </SheetTitle>
          <AmountDisplay size="r" className="mt-1" value={num(total)} unit="USDT" />
        </div>
        <InsetSection>
          <KeyValueCell label={t('payroll.sign.recipients', 'Recipients')} value={String(txs.length)} />
          <KeyValueCell label={t('payroll.sign.fee', 'Network fee')} value={`≈ ${num(fee, 2)} TRX`} />
          <KeyValueCell label={t('payroll.sign.from', 'From')} value={wallet.name} />
        </InsetSection>
        <SheetDescription asChild>
          <Subheadline level="2" Component="p" className="text-balance text-center text-ds-text-secondary">
            {t('payroll.sign.note', 'Signed transfers can’t be cancelled. The fee is paid in TRX.')}
          </Subheadline>
        </SheetDescription>
      </div>
    )
  },
})
