import type { SignRequest } from '@/kernel/signer'
import type { PropsWithClassname } from '@/shared/types/react'
import { cn } from '@/shared/lib/utils'
import { truncateString } from '@/shared/utils/truncateString'
import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type Step = Pick<SignRequest, 'purpose' | 'amount' | 'token' | 'to'>

const PURPOSE_DEFAULTS: Record<SignRequest['purpose'], { title: string, hint: string }> = {
  payment: { title: 'Payment', hint: 'The transfer to the recipient.' },
  fee: { title: 'Gasless fee', hint: 'Pays for the energy, so you do not burn TRX. Goes to the Gasless fee address.' },
  exchange: { title: 'Exchange', hint: 'Your USDT goes to Gasless; you get TRX back.' },
  trx: { title: 'TRX transfer', hint: 'A plain TRX transfer to the recipient.' },
}

/**
 * Shown before a connected wallet is asked to sign: how many prompts will
 * come, what each one is, and what Gasless will never ask for.
 */
export function ExternalSignNotice({ steps, className }: PropsWithClassname<{ steps: Step[] }>) {
  const { t } = useTranslation()
  const count = steps.length

  return (
    <div className={cn('rounded-lg border bg-card/40 p-3 space-y-2 text-sm', className)} data-testid="external-sign-notice">
      <p className="font-medium">
        {t('ownWallet.sign.title', {
          count,
          defaultValue: count === 1
            ? 'Your wallet will ask you to sign 1 transaction'
            : `Your wallet will ask you to sign ${count} transactions`,
        })}
      </p>
      <ol className="space-y-2">
        {steps.map((step, index) => (
          <li key={step.purpose} className="flex gap-2">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-xs">
              {index + 1}
            </span>
            <div className="min-w-0">
              <p>
                <span className="font-medium">
                  {t(`ownWallet.sign.purpose.${step.purpose}.title`, { defaultValue: PURPOSE_DEFAULTS[step.purpose].title })}
                </span>
                {': '}
                {step.amount}
                {' '}
                {step.token}
                {' → '}
                <span className="font-mono text-xs">{truncateString(step.to, 12)}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {t(`ownWallet.sign.purpose.${step.purpose}.hint`, { defaultValue: PURPOSE_DEFAULTS[step.purpose].hint })}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        {t('ownWallet.sign.signOnly', {
          defaultValue: 'Only sign. Gasless sends them together; each is valid for about 15 minutes. If a request in your wallet shows different amounts or addresses, reject it.',
        })}
      </p>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 mt-0.5 shrink-0" />
        {t('ownWallet.sign.never', {
          defaultValue: 'Gasless never asks for your recovery phrase, token approvals or account permission changes.',
        })}
      </p>
    </div>
  )
}

export function useSignPurposeText() {
  const { t } = useTranslation()
  return (purpose: SignRequest['purpose']) => ({
    title: t(`ownWallet.sign.purpose.${purpose}.title`, { defaultValue: PURPOSE_DEFAULTS[purpose].title }),
    hint: t(`ownWallet.sign.purpose.${purpose}.hint`, { defaultValue: PURPOSE_DEFAULTS[purpose].hint }),
  })
}
