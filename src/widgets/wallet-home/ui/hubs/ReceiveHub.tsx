import { FLAGS, isFlagOn } from '@/shared/config/flags'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Cell, Modal, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Building2, Info, QrCode, Receipt, Ticket } from 'lucide-react'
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
    <Modal className="!bg-ds-bg" open={open} onOpenChange={onOpenChange} header={<ModalHeader>{null}</ModalHeader>}>
      <div className="flex flex-col gap-8 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>*]:!m-0">
        {/* Walt ref-11: 28/34 bold centred title, 12 pt to one line of context, 32 pt to the first header. */}
        <div className="flex flex-col items-center gap-3 pt-6 text-center">
          <Title level="1" weight="1" Component="h2" className="walt-title-28 text-ds-text">{t('hub.receive.title', 'Receive')}</Title>
          <Text Component="p" className="text-ds-text-secondary">{t('hub.receive.subtitle', 'Ways to add money to your wallet')}</Text>
        </div>
        <HubSection separate title={t('hub.receive.crypto', 'Crypto')}>
          {[
            <HubOption
              key="deposit"
              icon={<QrCode />}
              tone="gray"
              title={t('hub.receive.cryptoDeposit', 'Crypto deposit')}
              subtitle={t('hub.receive.cryptoDepositFacts', 'USDT or TRX · From a wallet')}
              onClick={() => go(ROUTES.RECEIVE_TOKEN)}
            />,
            <HubOption
              key="exchange"
              icon={<Building2 />}
              tone="blue"
              title={t('hub.receive.fromExchangeShort', 'From an exchange')}
              subtitle={t('hub.receive.fromExchangeFactsShort', 'Withdraw USDT on TRON')}
              onClick={() => go(receivePath('home', { token: 'USDT', tips: 'exchange' }))}
            />,
          ]}
        </HubSection>
        {(social || FLAGS.paymentRequests || FLAGS.checks) && (
          <HubSection separate title={t('hub.receive.friends', 'From friends')}>
            {[
              (social || FLAGS.paymentRequests) && (
                <HubOption key="request" tone="purple" soon={!FLAGS.paymentRequests} icon={<Receipt />} title={t('hub.receive.request', 'Request a specific amount')} subtitle={t('hub.receive.requestFacts', 'Send a link or QR with the amount')} onClick={() => go(ROUTES.PAYMENT_REQUEST)} />
              ),
              (social || FLAGS.checks) && (
                <HubOption key="claim" tone="orange" soon={!FLAGS.checks} icon={<Ticket />} title={t('hub.receive.claim', 'Claim a check')} subtitle={t('hub.receive.claimFacts', 'Open a check link someone sent you')} onClick={() => go(ROUTES.CLAIM_CHECK)} />
              ),
            ]}
          </HubSection>
        )}
        {/* Walt's footer info row: one line with a leading icon, in its own card. */}
        <Section>
          <Cell className="!min-h-11" before={<Info className="size-5 text-ds-text-secondary" aria-hidden />}>
            <Subheadline level="1" Component="span" className="text-ds-text">
              {t('hub.receive.noteV3', 'Only USDT and TRX on TRON')}
            </Subheadline>
          </Cell>
        </Section>
      </div>
    </Modal>
  )
}
