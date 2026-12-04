import type { TransactionItem } from '@/entities/transaction'
import { isSentByWallet } from '@/entities/transaction'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Modal } from '@telegram-apps/telegram-ui'
import { AtSign, Layers, ScanLine, Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useExchangeAddress, useRecentActivity } from '../../model'
import { AddressAvatar } from '../shared'
import { HubOption, HubSection } from './HubOption'

function recentRecipients(items: TransactionItem[] | undefined, me: string, exchange?: string): string[] {
  const seen = new Set<string>()
  for (const tx of items ?? []) {
    if (isSentByWallet(tx.from, me) && tx.to !== exchange)
      seen.add(tx.to)
  }
  return [...seen].slice(0, 5)
}

/**
 * Send hub (Walt pattern). Job: "pay someone". Recent recipients first (one tap
 * to a prefilled form), then the ways to send, each with its facts. @username
 * and checks appear behind the socialPayments flag.
 */
export function SendHub({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const wallet = useWallet()
  const exchange = useExchangeAddress()
  const recent = useRecentActivity(wallet.address, 20)
  const recipients = recentRecipients(recent.items, wallet.address, exchange)
  const social = isFlagOn('socialPayments')
  const go = (to: string) => {
    onOpenChange(false)
    navigateForward(to)
  }

  return (
    <Modal className="!bg-ds-bg" open={open} onOpenChange={onOpenChange} header={<ModalHeader>{t('hub.send.title', 'Send')}</ModalHeader>}>
      <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2 [&>section]:!m-0">
        {recipients.length > 0 && (
          <section aria-label={t('hub.send.recent', 'Recent')} className="flex flex-col gap-2">
            <h3 className="px-4 text-footnote text-ds-text-secondary">{t('hub.send.recent', 'Recent')}</h3>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
              {recipients.map(address => (
                <button
                  key={address}
                  type="button"
                  aria-label={t('hub.send.toRecent', { defaultValue: 'Send to {{address}}', address })}
                  onClick={() => {
                    hapticImpact('light')
                    go(`${ROUTES.WALLET_TRANSFER}?to=${address}`)
                  }}
                  className="flex w-20 shrink-0 flex-col items-center gap-1.5 rounded-2xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
                >
                  <AddressAvatar address={address} size={48} />
                  <span className="tabular w-full truncate text-center text-caption text-ds-text">{`${address.slice(0, 4)}…${address.slice(-4)}`}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <HubSection title={t('hub.send.to', 'Send to')}>
          {[
            <HubOption
              key="address"
              icon={<ScanLine />}
              title={t('hub.send.address', 'A TRON address')}
              subtitle={t('hub.send.addressFacts', 'Paste or scan · About $1 fee in TRX')}
              onClick={() => go(ROUTES.WALLET_TRANSFER)}
            />,
            social && (
              <HubOption key="username" soon icon={<AtSign />} title={t('hub.send.username', 'A Telegram user (@username)')} subtitle={t('hub.send.usernameFacts', 'No address needed')} />
            ),
            social && (
              <HubOption key="check" soon icon={<Ticket />} title={t('hub.send.check', 'Create a check (link)')} subtitle={t('hub.send.checkFacts', 'Anyone with the link can claim it')} />
            ),
          ]}
        </HubSection>
        {/* Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007). */}
        {!isExternalWallet(wallet) && (
          <HubSection title={t('hub.send.many', 'Many people')}>
            {[
              <HubOption
                key="batch"
                icon={<Layers />}
                title={t('hub.send.batch', 'Batch transfer / payroll')}
                subtitle={t('hub.send.batchFacts', 'Up to 100 addresses in one go')}
                onClick={() => go(ROUTES.PREPARE_BATCH)}
              />,
            ]}
          </HubSection>
        )}
      </div>
    </Modal>
  )
}
