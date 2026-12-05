import type { SignStep } from './SignSteps'
import { LargeTitle, Subheadline } from '@telegram-apps/telegram-ui'
import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { shortAddress, SignSteps } from './SignSteps'

export { useSignPurposeText } from './SignSteps'

/**
 * What the user came to do, large: the first non-fee request ("120 USDT"),
 * then "to TRc1…z2Ab · + 4.2 TRX fee". Also on the error screen, so it is
 * clear what was not sent.
 */
export function SignHero({ steps, className, muted, from }: { steps: SignStep[], className?: string, muted?: boolean, from?: string }) {
  const { t, i18n } = useTranslation()
  const main = steps.find(step => step.purpose !== 'fee')
  const fees = steps.filter(step => step.purpose === 'fee')
  const amount = (value: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(value)
  if (!main)
    return null
  return (
    <div className={cn('flex flex-col items-center gap-1 pb-1 pt-2 text-center', className)} data-testid="sign-hero">
      {from && (
        <Subheadline level="2" Component="p" className="text-ds-text-secondary" data-testid="sign-from">
          {t('ownWallet.sign.from', { name: from, defaultValue: 'From {{name}}' })}
        </Subheadline>
      )}
      {/* Muted and struck through on the error screen: this amount was not sent. */}
      <LargeTitle weight="1" Component="p" className={cn('tabular', muted ? 'text-ds-text-secondary line-through decoration-2' : 'text-ds-text')}>
        {amount(main.amount)}
        {' '}
        <span className="text-ds-text-secondary">{main.token}</span>
      </LargeTitle>
      <Subheadline level="1" Component="p" className="tabular text-ds-text-secondary">
        {t('ownWallet.sign.heroTo', { address: shortAddress(main.to), defaultValue: 'to {{address}} on TRON' })}
        {fees.map(fee => (
          <span key={fee.to}>
            {' · '}
            {t('ownWallet.sign.heroFee', { amount: amount(fee.amount), token: fee.token, defaultValue: '{{amount}} {{token}} fee' })}
          </span>
        ))}
      </Subheadline>
    </div>
  )
}

/**
 * Before a connected wallet is asked to sign (spec 015): how many requests
 * will come, what each one is, and what Gasless never asks for.
 */
export function ExternalSignNotice({ steps, wallet, from, className }: { steps: SignStep[], wallet?: string, from?: string, className?: string }) {
  const { t } = useTranslation()
  const count = steps.length
  const app = wallet ?? t('ownWallet.prompt.yourWallet', 'your wallet')
  const appCap = app.charAt(0).toUpperCase() + app.slice(1)
  return (
    <div className={cn('flex flex-col gap-3', className)} data-testid="external-sign-notice">
      <SignHero steps={steps} from={from} />
      {/* A caption for the list, not a second title under the hero. */}
      <div className="px-4">
        <Subheadline level="2" weight="2" Component="h2" className="text-ds-text">
          {t('ownWallet.sign.headline', { count, defaultValue_one: 'You will sign 1 transaction', defaultValue_other: 'You will sign {{count}} transactions' })}
        </Subheadline>
        <Subheadline level="2" Component="p" className="mt-0.5 text-ds-text-secondary">
          {count > 1
            ? t('ownWallet.sign.howMany', { wallet: appCap, defaultValue: '{{wallet}} asks for each one. Nothing is sent until you have signed them all.' })
            : t('ownWallet.sign.howOne', { wallet: appCap, defaultValue: '{{wallet}} asks you to approve it. Nothing is sent before that.' })}
        </Subheadline>
      </div>
      <SignSteps steps={steps} />
      {/* One safety note under the list, not two blocks of small grey text. */}
      <Subheadline level="2" Component="p" className="flex items-start gap-2 px-4 text-ds-text-secondary">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ds-success" aria-hidden />
        <span>
          {t('ownWallet.sign.rejectHint', { defaultValue: 'Reject a request if its amount or address differs from this list. Each one is valid for about 15 minutes.' })}
          {' '}
          {t('ownWallet.sign.never', {
            defaultValue: 'Gasless never asks for your recovery phrase, token approvals or account permission changes.',
          })}
        </span>
      </Subheadline>
    </div>
  )
}
