import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { createDialogPromiser } from '@/shared/lib/dialog-promise'
import { Button } from '@/shared/ui/button'
import { DrawerDescription, DrawerTitle } from '@/shared/ui/drawer'
import { formatToken } from '@/widgets/wallet-home'
import { useTranslation } from 'react-i18next'
import { useCreateBatchStore } from '../Batch.stores/store'

/**
 * Last step before signing: what will happen, then "Sign and send" or Cancel.
 * Rendered inside the app's dialog host (a vaul drawer portalled to <body>),
 * so it uses the token-styled Button, not TGUI (TGUI vars exist only inside
 * AppRoot). Closing the drawer rejects, exactly as before.
 */
export const AskConfirmTx = createDialogPromiser({
  Component({ resolve, reject }) {
    const { t, i18n } = useTranslation()
    // Read-only: the numbers the user is about to sign.
    const txs = useCreateBatchStore(s => s.rawTransactions)
    const total = txs.reduce((sum, tx) => sum + tx.amount, 0)

    return (
      <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-4">
        <div className="space-y-2 text-center">
          <DrawerTitle className="text-title3 font-semibold text-ds-text">
            {t('payroll.sign.title', 'Sign the batch?')}
          </DrawerTitle>
          <DrawerDescription className="text-subhead text-ds-text-secondary">
            {t('payroll.sign.text', {
              defaultValue: 'You send {{amount}} to {{count}} addresses. Signed transfers can\'t be cancelled.',
              amount: formatToken(total, AVAILABLE_TOKENS.USDT, i18n.language),
              count: txs.length,
            })}
          </DrawerDescription>
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="primary" size="lg" onClick={() => resolve()}>
            {t('payroll.sign.button', 'Sign and send')}
          </Button>
          <Button variant="neutral" size="lg" onClick={reject}>
            {t('payroll.sign.cancel', 'Cancel')}
          </Button>
        </div>
      </div>
    )
  },
})
