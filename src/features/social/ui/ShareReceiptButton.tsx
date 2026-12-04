import { getTronscanLink } from '@/entities/transaction'
import { FLAGS } from '@/shared/config/flags'
import { shareUrl, shareWithFallback } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { findSentTransfer } from '../model/sent-transfers'

/**
 * "Share receipt" on the transfer result page (VITE_FF_RECEIPTS). The backend
 * builds the card from on-chain data, so a receipt cannot claim a fake amount.
 * If the backend is unavailable, falls back to a plain Tronscan link share.
 */
export function ShareReceiptButton({ txid }: { txid: string }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const sent = findSentTransfer(txid)

  if (!FLAGS.receipts || !sent)
    return null

  const fallbackText = t('social.receipt.fallbackText', 'Sent {{amount}} {{token}} to {{to}} with Gasless', {
    amount: sent.amount,
    token: sent.token,
    to: shortAddress(sent.to),
  })

  const handle = async () => {
    setBusy(true)
    try {
      // Right after sending the tx may not be indexed yet: retry once.
      const receipt = await socialApi.createReceipt(txid)
        .catch(() => new Promise(r => setTimeout(r, 3000)).then(() => socialApi.createReceipt(txid)))
      await shareWithFallback({
        preparedMessageId: receipt.preparedMessageId,
        url: receipt.tronscanUrl,
        text: fallbackText,
      })
    }
    catch {
      // 404 right after sending = not indexed yet; share the plain link instead.
      shareUrl(getTronscanLink(txid), fallbackText)
    }
    finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="outline" className="gap-2" onClick={handle} disabled={busy} data-testid="share-receipt">
      <Share2 className="size-4" />
      {t('social.receipt.share', 'Share receipt')}
    </Button>
  )
}
