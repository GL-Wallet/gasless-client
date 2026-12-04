import { isExternalWallet, useWallet } from '@/entities/wallet'
import { sendPath, useQuickSend } from '@/features/wallet-actions/transfer'
import { feeIsInTrx, FLAGS, isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { RecipientChip } from '@/widgets/send'
import { Caption, Modal } from '@telegram-apps/telegram-ui'
import { AtSign, Layers, ScanLine, Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { HubOption, HubSection } from './HubOption'

/**
 * Send hub (Walt pattern). Job: "pay someone". Recent recipients first (one tap
 * to a prefilled form), then the ways to send, each with its facts. @username
 * and checks appear behind the socialPayments flag.
 */
export function SendHub({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  // Recent recipients with contact names (address book, flag socialPayments).
  const { recipients, open: openQuickSend } = useQuickSend(5)
  const social = isFlagOn('socialPayments')
  const wallet = useWallet()
  const go = (to: string) => {
    onOpenChange(false)
    navigateForward(to)
  }

  return (
    <Modal className="!bg-ds-bg" open={open} onOpenChange={onOpenChange} header={<ModalHeader>{t('hub.send.title', 'Send')}</ModalHeader>}>
      <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2 [&>section]:!m-0">
        {recipients.length > 0 && (
          <section aria-label={t('hub.send.recent', 'Recent')} className="flex flex-col gap-2">
            <Caption level="1" Component="h3" className="px-4 text-ds-text-secondary">{t('hub.send.recent', 'Recent')}</Caption>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
              {recipients.map(r => (
                <RecipientChip
                  key={r.address}
                  address={r.address}
                  label={r.label}
                  username={r.username}
                  onClick={() => {
                    hapticImpact('light')
                    onOpenChange(false)
                    openQuickSend(r)
                  }}
                />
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
              subtitle={feeIsInTrx() ? t('hub.send.addressFactsShort', 'Paste or scan · ~$1 fee') : t('hub.send.addressFactsV2', 'Paste or scan · Fee paid in USDT')}
              onClick={() => go(sendPath())}
            />,
            social && (
              <HubOption key="username" soon icon={<AtSign />} title={t('hub.send.username', 'A Telegram user (@username)')} subtitle={t('hub.send.usernameFacts', 'No address needed')} />
            ),
            // Checks are funded from the in-app key: not for a connected wallet (spec 007).
            (social || FLAGS.checks) && !isExternalWallet(wallet) && (
              <HubOption key="check" soon={!FLAGS.checks} icon={<Ticket />} title={t('hub.send.check', 'Create a check (link)')} subtitle={t('hub.send.checkFacts', 'Anyone with the link can claim it')} onClick={() => go(ROUTES.CHECKS)} />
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
