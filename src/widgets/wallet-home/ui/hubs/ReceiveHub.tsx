import { FLAGS, isFlagOn } from '@/shared/config/flags'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Modal } from '@telegram-apps/telegram-ui'
import { ArrowDownToLine, Building2, Receipt, Ticket } from 'lucide-react'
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
      <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2 [&>section]:!m-0">
        <HubSection title={t('hub.receive.crypto', 'Crypto on TRON')}>
          {[
            <HubOption
              key="usdt"
              icon={<img src="/icons/usdt.png" alt="" className="!size-10 rounded-full" />}
              title={t('hub.receive.usdt', 'USDT on TRON')}
              subtitle={t('hub.receive.facts', 'No fee · Arrives in about 1 min')}
              onClick={() => go(receivePath('home', { token: 'USDT' }))}
            />,
            <HubOption
              key="trx"
              icon={<img src="/icons/tron.png" alt="" className="!size-10 rounded-full" />}
              title={t('hub.receive.trx', 'TRX')}
              subtitle={t('hub.receive.trxFacts', 'Pays the network fee when you send USDT')}
              onClick={() => go(receivePath('home', { token: 'TRX' }))}
            />,
          ]}
        </HubSection>
        <HubSection title={t('hub.receive.other', 'Other ways')}>
          {[
            <HubOption
              key="exchange"
              icon={<Building2 />}
              title={t('hub.receive.fromExchange', 'From an exchange or another wallet')}
              subtitle={t('hub.receive.fromExchangeFacts', 'Withdraw USDT with the TRC-20 network')}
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
        <p className="flex items-center gap-2 px-4 text-footnote text-ds-text-secondary">
          <ArrowDownToLine className="size-4 shrink-0" aria-hidden />
          {t('hub.receive.note', 'Only USDT and TRX on the TRON network. Other networks are lost.')}
        </p>
      </div>
    </Modal>
  )
}
