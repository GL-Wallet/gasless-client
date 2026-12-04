import { FLAGS, isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { ReceiveMethods } from '@/widgets/receive-methods'
import { Cell, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Info, Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { HubOption } from './HubOption'

/**
 * Receive hub (Walt ref-11 method hub). Job: "how do I get money in?" Each way
 * in has its own screen (ReceiveMethods): request via link, the exchange step
 * guide, the address with QR, buy. One TRON address takes USDT and TRX, so
 * there is no token or network step. Claiming a check shows behind its flag.
 */
export function ReceiveHub({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const checks = isFlagOn('socialPayments') || FLAGS.checks
  const go = (to: string) => {
    onOpenChange(false)
    navigateForward(to)
  }

  return (
    <FloatingSheet className="!bg-ds-bg" open={open} onOpenChange={onOpenChange}>
      <div className="flex flex-col gap-6 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>*]:!m-0">
        {/* Walt ref-11: 28/34 bold centred title, one line of context. */}
        <div className="flex flex-col items-center gap-3 pt-6 text-center">
          <Title level="1" weight="1" Component="h2" className="walt-title-28 text-ds-text">{t('hub.receive.title', 'Receive')}</Title>
          <Text Component="p" className="text-ds-text-secondary">{t('receive.method.question', 'How do you want to get USDT?')}</Text>
        </div>
        <ReceiveMethods source="home" onPick={() => onOpenChange(false)} />
        {checks && (
          <Section>
            <HubOption tone="orange" soon={!FLAGS.checks} icon={<Ticket />} title={t('hub.receive.claim', 'Claim a check')} subtitle={t('hub.receive.claimFacts', 'Open a check link someone sent you')} onClick={() => go(ROUTES.CLAIM_CHECK)} />
          </Section>
        )}
        {/* Walt's footer info row: one line with a leading icon, in its own card. */}
        <Section>
          <Cell multiline className="!min-h-11" before={<Info className="size-5 text-ds-text-secondary" aria-hidden />}>
            <Subheadline level="1" Component="span" className="text-ds-text">
              {t('receive.method.note', 'One TRON address receives USDT and TRX')}
            </Subheadline>
          </Cell>
        </Section>
      </div>
    </FloatingSheet>
  )
}
