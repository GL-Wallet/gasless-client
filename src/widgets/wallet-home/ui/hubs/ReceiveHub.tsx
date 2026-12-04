import { FLAGS, feeIsInTrx, isFlagOn } from '@/shared/config/flags'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Caption, Modal } from '@telegram-apps/telegram-ui'
import { AlertTriangle, Building2, Receipt, Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { HubOption, HubSection } from './HubOption'

/**
 * Receive hub (Walt "Deposit" pattern). Job: "how do I get money in?" Grouped
 * ways in, each with the facts that matter (fee, time); every option opens its
 * own flow. Request and check options appear behind the socialPayments flag.
 */
export function ReceiveHub({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const social = isFlagOn('socialPayments')
  const go = (to: string) => {
    onOpenChange(false)
    navigateForward(to)
  }

  return (
    <Modal className="!bg-ds-bg" open={open} onOpenChange={onOpenChange} header={<ModalHeader>{t('hub.receive.title', 'Receive')}</ModalHeader>}>
      <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0 [&>section:first-child_header]:!pt-1">
        <HubSection title={t('hub.receive.crypto', 'Crypto on TRON')}>
          {[
            <HubOption
              key="usdt"
              icon={<img src="/icons/usdt.png" alt="" className="!size-10 rounded-full" />}
              title={t('hub.receive.usdt', 'USDT on TRON')}
              subtitle={t('hub.receive.factsShort', 'No fee · About 1 min')}
              onClick={() => go(receivePath('home', { token: 'USDT' }))}
            />,
            <HubOption
              key="trx"
              icon={<img src="/icons/tron.png" alt="" className="!size-10 rounded-full" />}
              title={t('hub.receive.trx', 'TRX')}
              subtitle={feeIsInTrx() ? t('hub.receive.trxFactsShort', 'For network fees') : t('hub.receive.factsShort', 'No fee · About 1 min')}
              onClick={() => go(receivePath('home', { token: 'TRX' }))}
            />,
          ]}
        </HubSection>
        <HubSection title={t('hub.receive.other', 'Other ways')}>
          {[
            <HubOption
              key="exchange"
              icon={<Building2 />}
              title={t('hub.receive.fromExchangeShort', 'From an exchange')}
              subtitle={t('hub.receive.fromExchangeFactsShort', 'Withdraw USDT on the TRON network')}
              onClick={() => go(receivePath('home', { token: 'USDT', tips: 'exchange' }))}
            />,
            (social || FLAGS.paymentRequests) && (
              <HubOption key="request" soon={!FLAGS.paymentRequests} icon={<Receipt />} title={t('hub.receive.request', 'Request a specific amount')} subtitle={t('hub.receive.requestFacts', 'Send a link or QR with the amount')} onClick={() => go(ROUTES.PAYMENT_REQUEST)} />
            ),
            (social || FLAGS.checks) && (
              <HubOption key="claim" soon={!FLAGS.checks} icon={<Ticket />} title={t('hub.receive.claim', 'Claim a check')} subtitle={t('hub.receive.claimFacts', 'Open a check link someone sent you')} onClick={() => go(ROUTES.CLAIM_CHECK)} />
            ),
          ]}
        </HubSection>
        <Caption level="1" Component="p" className="flex items-start gap-2 px-4 text-ds-text">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ds-warning" aria-hidden />
          {t('hub.receive.noteV2', 'Only USDT and TRX on TRON. Funds sent on other networks are lost.')}
        </Caption>
      </div>
    </Modal>
  )
}
