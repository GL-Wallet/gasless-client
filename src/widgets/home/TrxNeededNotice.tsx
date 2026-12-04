import type { PropsWithClassname } from '@/shared/types/react'
import { exchangePath } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Banner, Button, IconContainer } from '@telegram-apps/telegram-ui'
import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** TGUI Banner. Shown only when USDT is there and TRX does not cover the network fee (paid in TRX). */
export function TrxNeededNotice({
  minTrx,
  className,
}: PropsWithClassname<{ minTrx: number }>) {
  const { t, i18n } = useTranslation()
  const amount = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(Math.ceil(minTrx * 10) / 10)

  return (
    <Banner
      type="inline"
      className={cn('!rounded-card !bg-tg-section', className)}
      before={(
        <IconContainer className="!bg-ds-warning-bg !text-ds-warning">
          <TriangleAlert className="size-5" aria-hidden />
        </IconContainer>
      )}
      header={t('home.trxNeeded.title')}
      description={t('home.trxNeeded.description', { amount })}
    >
      <Button className="min-h-11" mode="bezeled" size="s" onClick={() => navigateForward(exchangePath({ from: 'USDT', to: 'TRX' }))}>
        {t('home.trxNeeded.button')}
      </Button>
    </Banner>
  )
}
