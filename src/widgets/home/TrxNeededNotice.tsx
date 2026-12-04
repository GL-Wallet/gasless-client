import type { PropsWithClassname } from '@/shared/types/react'
import { exchangePath } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { InlineStatus } from '@/shared/ui/status'
import { Button } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/** Shown only when USDT is there and TRX does not cover the network fee (paid in TRX). */
export function TrxNeededNotice({
  minTrx,
  className,
}: PropsWithClassname<{ minTrx: number }>) {
  const { t, i18n } = useTranslation()
  const amount = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(Math.ceil(minTrx * 10) / 10)

  return (
    <InlineStatus
      tone="warning"
      className={className}
      title={t('home.trxNeeded.title')}
      action={(
        <Button className="min-h-11" mode="bezeled" size="m" onClick={() => navigateForward(exchangePath({ from: 'USDT', to: 'TRX' }))}>
          {t('home.trxNeeded.button')}
        </Button>
      )}
    >
      {t('home.trxNeeded.description', { amount })}
    </InlineStatus>
  )
}
