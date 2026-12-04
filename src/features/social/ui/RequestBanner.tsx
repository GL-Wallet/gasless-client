import type { TransferDraft } from '../model/transfer-draft'
import { InlineStatus } from '@/shared/ui/status'
import { useTranslation } from 'react-i18next'

/** Shown on Send when it was prefilled from a payment request. */
export function RequestBanner({ context }: { context: NonNullable<TransferDraft['context']> }) {
  const { t } = useTranslation()
  return (
    <div data-testid="request-banner">
      <InlineStatus
        tone="warning"
        title={context.requesterName
          ? t('social.request.bannerFrom', { defaultValue: 'Payment request from {{name}} · requests can be faked', name: context.requesterName })
          : t('social.request.banner', 'Payment request · requests can be faked')}
      >
        {context.note && <p className="break-words">{context.note}</p>}
        <p className="text-ds-text-secondary">{t('social.request.bannerHint', 'Check the address and amount before you send.')}</p>
      </InlineStatus>
    </div>
  )
}
