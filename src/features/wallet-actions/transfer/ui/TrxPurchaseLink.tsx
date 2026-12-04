import type { Balances } from '@/kernel/tron'

import { feeIsInTrx } from '@/shared/config/flags'
import { exchangePath } from '@/shared/constants/routes'
import { LinkItem } from '@/shared/ui/link-item'
import { Coins } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface Props {
  /** TRX the transfer needs for its fee (bandwidth included). */
  need?: number
  balances: Balances
}

/** Shown only when the TRX balance does not cover the transfer fee. */
export function TrxPurchaseLink({ need, balances }: Props) {
  const { t } = useTranslation()
  if (!need || !feeIsInTrx())
    return null
  if (balances.TRX >= need)
    return null

  return (
    <LinkItem
      icon={<Coins className="size-5" />}
      description={t('transfer.getTrxLink')}
      href={exchangePath({ from: 'USDT', to: 'TRX' })}
      className="bg-secondary/60 dark:border-neutral-500"
    />
  )
}
