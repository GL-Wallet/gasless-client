import { fetchTransactionList } from '@/entities/transaction/model/queries'
import { useWallet } from '@/entities/wallet'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useQuery } from '@tanstack/react-query'
import { BookUser } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { mergeRecipients, useAddressBookStore } from '../model/address-book'
import { shortAddress } from '../model/format'

interface Props {
  selected?: string
  onPick: (address: string, username?: string) => void
}

/** "Recent" chips above the Send address field (VITE_FF_ADDRESS_BOOK). */
export function RecipientChips({ selected, onPick }: Props) {
  const { t } = useTranslation()
  const wallet = useWallet()
  const { entries, loaded, load } = useAddressBookStore()

  useEffect(() => {
    if (!loaded)
      load()
  }, [loaded, load])

  const { data: history = [] } = useQuery({
    queryKey: ['recent-recipients-history', wallet.address],
    queryFn: () => fetchTransactionList(wallet.address, AVAILABLE_TOKENS.USDT, { limit: 50 }),
    enabled: !!wallet.address,
    staleTime: 60_000,
    retry: false,
  })

  const recipients = useMemo(
    () => mergeRecipients(entries, history, wallet.address),
    [entries, history, wallet.address],
  )

  if (!recipients.length)
    return null

  return (
    <div className="space-y-2" data-testid="recent-recipients">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <BookUser className="size-3.5" />
        <span>{t('social.addressBook.recent', 'Recent')}</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {recipients.map(r => (
          <button
            key={r.address}
            type="button"
            onClick={() => onPick(r.address, r.username)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-left text-xs transition-colors ${
              selected === r.address
                ? 'border-primary bg-primary/10'
                : 'border-input bg-secondary/40 hover:bg-secondary'
            }`}
          >
            <span className="block font-medium leading-tight">
              {r.label || (r.username ? `@${r.username}` : shortAddress(r.address, 8, 6))}
            </span>
            {(r.label || r.username) && (
              <span className="block text-[10px] text-muted-foreground leading-tight">
                {shortAddress(r.address, 8, 6)}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
