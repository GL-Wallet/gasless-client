import type { PropsWithClassname } from '@/shared/types/react'
import { Button } from '@telegram-apps/telegram-ui'

import { Share } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { shareURL } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { CopyToClipboard } from '@/shared/ui/copy-to-clipboard'

interface Props {
  tronscanLink: string
  transactionLink: string
}

export function TransactionLink({
  transactionLink,
  className,
}: PropsWithClassname<Props>) {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'w-full flex items-center justify-between space-x-6',
        className,
      )}
    >
      <Button
        onClick={() => shareURL(transactionLink)}
        mode="bezeled"
        size="l"
        stretched
        after={<Share className="size-5" />}
      >
        {t('transaction.link')}
      </Button>

      <div className="flex items-center space-x-5">
        <CopyToClipboard size={5} value={transactionLink} />
      </div>
    </div>
  )
}
