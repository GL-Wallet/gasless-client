import type { RecentRecipient } from '@/features/wallet-actions/transfer'
import { Tappable } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { shortAddress } from '@/shared/lib/contacts'
import { hapticImpact } from '@/shared/lib/telegram'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'
import './home-life.css'

/**
 * Quick send: a row of up to 8 recent recipients (48 pt avatar over a 12 pt
 * name). It moved off Home (owner 2026-12-04) to the Send recipient step as
 * "Recent": a tap fills the recipient.
 */
export function QuickSend({ recipients, onPick }: {
  recipients: Pick<RecentRecipient, 'address' | 'label' | 'username'>[]
  onPick: (r: Pick<RecentRecipient, 'address' | 'label' | 'username'>) => void
}) {
  const { t } = useTranslation()
  if (!recipients.length)
    return null
  return (
    <div className="hl-quick -mx-4 flex gap-3 overflow-x-auto px-4 py-1" data-testid="send-recent">
      {recipients.map(r => (
        <Tappable
          key={r.address}
          Component="button"
          type="button"
          className="hl-quick-item"
          aria-label={t('home.quick.to', { defaultValue: 'Send to {{name}}', name: r.label ?? r.username ?? shortAddress(r.address) })}
          onClick={() => {
            hapticImpact('light')
            onPick(r)
          }}
        >
          <IdentityAvatar address={r.address} name={r.label ?? r.username} size={48} />
          <span className="hl-quick-name">{r.label ?? (r.username ? `@${r.username}` : `…${r.address.slice(-4)}`)}</span>
        </Tappable>
      ))}
    </div>
  )
}
