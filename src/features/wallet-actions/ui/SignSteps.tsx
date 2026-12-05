import type { CSSProperties } from 'react'
import type { SignRequest } from '@/kernel/signer'
import { Timeline, Typography } from '@telegram-apps/telegram-ui'
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'

export type SignStep = Pick<SignRequest, 'purpose' | 'amount' | 'token' | 'to'>

const PURPOSE_DEFAULTS: Record<SignRequest['purpose'], { title: string, hint: string }> = {
  payment: { title: 'Payment', hint: '' },
  fee: { title: 'Gasless fee', hint: 'Paid in TRX, covers the network cost' },
  exchange: { title: 'Exchange', hint: 'Your USDT goes to Gasless; you get TRX back.' },
  trx: { title: 'TRX transfer', hint: 'A plain TRX transfer to the recipient.' },
}

export function useSignPurposeText() {
  const { t } = useTranslation()
  return (purpose: SignRequest['purpose']) => ({
    title: t(`ownWallet.sign.purpose.${purpose}.title`, { defaultValue: PURPOSE_DEFAULTS[purpose].title }),
    hint: PURPOSE_DEFAULTS[purpose].hint ? t(`ownWallet.sign.purpose.${purpose}.hint`, { defaultValue: PURPOSE_DEFAULTS[purpose].hint }) : '',
  })
}

export function shortAddress(address: string) {
  return address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address
}

type StepState = 'todo' | 'current' | 'done'

/**
 * The transactions a connected wallet will be asked to sign, in order (spec
 * 015), as a TGUI Timeline: what each one is, how much and to whom. With
 * `current` it is also the progress ("Request 1 of 2"): signed requests are
 * filled, the open one is next in line and says where to look.
 */
export function SignSteps({ steps, current, className }: { steps: SignStep[], current?: number, className?: string }) {
  const { t, i18n } = useTranslation()
  const purposeText = useSignPurposeText()
  const amount = (value: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(value)

  return (
    <div
      className={cn('walt-card', className)}
      // TGUI greys are below 4.5:1 on this surface: the address lines use the
      // DS secondary text, the dots of requests still to come a 3:1 grey.
      style={{
        '--tgui--hint_color': 'var(--ds-text-secondary)',
        '--tgui--quartenary_bg_color': 'color-mix(in srgb, var(--ds-text) 45%, transparent)',
      } as CSSProperties}
      data-testid="sign-steps"
    >
      {/* Before signing, the first request is "next up" (TGUI pre-active). */}
      <Timeline active={current ?? 0} className="!gap-5 !px-4 !py-4 [&>li]:!gap-4">
        {steps.map((step, index) => {
          const state: StepState = current === undefined ? 'todo' : index < current ? 'done' : index === current ? 'current' : 'todo'
          const { title, hint } = purposeText(step.purpose)
          return (
            <Timeline.Item
              key={`${step.purpose}-${index}`}
              header={title}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="tabular block text-ds-text">
                {amount(step.amount)}
                {' '}
                {step.token}
              </span>
              <span className="tabular block">
                {t('ownWallet.sign.to', { address: shortAddress(step.to), defaultValue: 'To {{address}}' })}
              </span>
              {hint && <span className="block">{hint}</span>}
              {state === 'done' && (
                <span className="mt-0.5 flex items-center gap-1 text-ds-success">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  {t('ownWallet.sign.signed', 'Signed')}
                </span>
              )}
              {state === 'current' && (
                <Typography weight="2" className="mt-0.5 block text-ds-text">
                  {t('ownWallet.sign.waiting', 'Waiting for your approval…')}
                </Typography>
              )}
            </Timeline.Item>
          )
        })}
      </Timeline>
    </div>
  )
}
