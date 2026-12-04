import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { createDialogPromiser } from '@/shared/lib/dialog-promise'
import { SheetDescription } from '@/shared/ui/floating-sheet'
import { SheetTitle } from '@/shared/ui/modal-header'
import { formatToken } from '@/widgets/wallet-home'
import { Button, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { useCreateBatchStore } from '../Batch.stores/store'

/**
 * Last step before signing: what will happen, then "Sign and send" or Cancel.
 * Rendered inside the app's dialog host (a FloatingSheet inside AppRoot), so it
 * uses TGUI. Closing the sheet rejects, exactly as before.
 */
export const AskConfirmTx = createDialogPromiser({
  Component({ resolve, reject }) {
    const { t, i18n } = useTranslation()
    // Read-only: the numbers the user is about to sign.
    const txs = useCreateBatchStore(s => s.rawTransactions)
    const total = txs.reduce((sum, tx) => sum + tx.amount, 0)

    return (
      <div className="flex flex-col gap-5 px-4 pb-4">
        <div className="space-y-2 text-center">
          <SheetTitle>
            <Title level="3" weight="2" Component="span" className="text-ds-text">{t('payroll.sign.title', 'Sign the batch?')}</Title>
          </SheetTitle>
          <SheetDescription asChild>
            <Subheadline level="1" Component="p" className="text-ds-text-secondary">
              {t('payroll.sign.text', {
                defaultValue: 'You send {{amount}} to {{count}} addresses. Signed transfers can\'t be cancelled.',
                amount: formatToken(total, AVAILABLE_TOKENS.USDT, i18n.language),
                count: txs.length,
              })}
            </Subheadline>
          </SheetDescription>
        </div>
        <div className="flex flex-col gap-2">
          <Button mode="filled" size="l" stretched onClick={() => resolve()}>
            {t('payroll.sign.button', 'Sign and send')}
          </Button>
          <Button mode="bezeled" size="l" stretched onClick={reject}>
            {t('payroll.sign.cancel', 'Cancel')}
          </Button>
        </div>
      </div>
    )
  },
})
