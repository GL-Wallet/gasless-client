import type { Balances } from '@/kernel/tron'

import { ROUTES } from '@/shared/constants/routes'
import { Button } from '@/shared/ui/button'
import { InlineStatus } from '@/shared/ui/status'
import { Link } from 'wouter'

interface Props {
  need?: number
  balances: Balances
}

export function TrxPurchaseLink({ need, balances }: Props) {
  if (!need)
    return null
  if (balances.TRX >= need)
    return null

  return (
    <InlineStatus
      tone="warning"
      title="Not enough TRX for the fee"
      action={(
        <Button asChild variant="secondary" size="sm">
          <Link href={ROUTES.WALLET_EXCHANGE}>Buy TRX using USDT</Link>
        </Button>
      )}
    >
      This transfer needs a little TRX for the network fee. You can buy it with USDT.
    </InlineStatus>
  )
}
