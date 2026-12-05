import { Cell, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { ReceiveMethods } from '@/widgets/receive-methods'
import './receive-life.css'

/**
 * Receive entry from the setup checklist, Activity, Send and the asset page
 * (Walt ref-11 method hub): "How do you want to get USDT?" Each way in opens
 * the address page with its own steps. `back` (the origin) is passed on, so
 * "Done" after the deposit lands returns there.
 */
export function ReceiveMethodsPage() {
  const { t } = useTranslation()
  const query = new URLSearchParams(useSearch())
  const back = query.get('back') ?? undefined
  return (
    <div className="rl-page walt-stagger flex w-full flex-col gap-6 [&>*]:shrink-0">
      <header className="relative flex flex-col items-center gap-4 pt-6 text-center">
        <span aria-hidden className="rl-ambient" />
        <span className="rl-coins" data-waiting>
          <img src="/icons/usdt.png" alt="" className="rl-coin" />
          <img src="/icons/tron.png" alt="" className="rl-coin rl-coin--back" />
        </span>
        <div className="flex flex-col gap-2">
          <Title level="1" weight="1" Component="h1" className="text-ds-text">{t('receive.method.question', 'How do you want to get USDT?')}</Title>
          <Text Component="p" className="mx-auto max-w-80 text-ds-text-secondary">{t('receive.method.lead', 'Pick a way and we\'ll show you each step.')}</Text>
        </div>
      </header>
      <ReceiveMethods source="home" back={back} depth={2} />
      <Section>
        <Cell multiline className="!min-h-11" before={<Info className="size-5 text-ds-text-secondary" aria-hidden />}>
          <Subheadline level="1" Component="span" className="text-ds-text">
            {t('receive.method.note', 'One TRON address receives USDT and TRX')}
          </Subheadline>
        </Cell>
      </Section>
    </div>
  )
}
