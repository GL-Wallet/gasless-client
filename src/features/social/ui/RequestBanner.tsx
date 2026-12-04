import type { TransferDraft } from '../model/transfer-draft'
import { HandCoins } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Shown on Send when it was opened from a payment request link. */
export function RequestBanner({ context }: { context: NonNullable<TransferDraft['context']> }) {
  const { t } = useTranslation()
  return (
    <div className="flex gap-3 rounded-md border bg-secondary/40 p-3" data-testid="request-banner">
      <HandCoins className="size-5 shrink-0 mt-0.5" />
      <div className="text-sm space-y-1">
        <p className="font-medium">
          {context.requesterName
            ? t('social.request.bannerFrom', 'Payment request from {{name}}', { name: context.requesterName })
            : t('social.request.banner', 'Payment request')}
        </p>
        {context.note && <p className="text-muted-foreground break-words">{context.note}</p>}
        <p className="text-xs text-muted-foreground">
          {t('social.request.bannerHint', 'Check the address and amount before you send. Requests can be faked.')}
        </p>
      </div>
    </div>
  )
}
