import type { PropsWithClassname } from '@/shared/types/react'
import { ROUTES } from '@/shared/constants/routes'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Fuel } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/** Shown only when USDT is there and TRX does not cover the fee. */
export function TrxNeededNotice({
  minTrx,
  className,
}: PropsWithClassname<{ minTrx: number }>) {
  const { t } = useTranslation()

  return (
    <section
      className={cn('w-full rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 space-y-3', className)}
    >
      <div className="flex gap-3">
        <Fuel className="size-5 shrink-0 text-amber-500 mt-0.5" />
        <div className="space-y-1">
          <h2 className="font-semibold">{t('home.trxNeeded.title')}</h2>
          <p className="text-sm text-muted-foreground">
            {t('home.trxNeeded.description', {
              amount: Math.ceil(minTrx * 10) / 10,
            })}
          </p>
        </div>
      </div>
      <Button className="w-full" onClick={() => navigate(ROUTES.WALLET_EXCHANGE)}>
        {t('home.trxNeeded.button')}
      </Button>
    </section>
  )
}
