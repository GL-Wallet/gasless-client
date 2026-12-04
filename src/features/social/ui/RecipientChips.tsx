import { fetchTransactionList } from '@/entities/transaction/model/queries'
import { useWallet } from '@/entities/wallet'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { hapticSelection } from '@/shared/lib/telegram'
import { useQuery } from '@tanstack/react-query'
import { Cell, Section } from '@telegram-apps/telegram-ui'
import { Check } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { mergeRecipients, useAddressBookStore } from '../model/address-book'
import { shortAddress } from '../model/format'
import { PersonAvatar } from './kit/PersonAvatar'

interface Props {
  selected?: string
  onPick: (address: string, username?: string) => void
  /** Rows to show (most recent first). */
  limit?: number
}

/**
 * Address book on Send (VITE_FF_ADDRESS_BOOK, spec 016): a TGUI Section of
 * Cells with an Avatar, saved contacts and recent recipients merged. Props
 * are unchanged, so the Send recipient step keeps working with it.
 */
export function RecipientChips({ selected, onPick, limit = 5 }: Props) {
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
    () => mergeRecipients(entries, history, wallet.address).slice(0, limit),
    [entries, history, wallet.address, limit],
  )

  if (!recipients.length)
    return null

  return (
    <Section
      className="[&>div]:!rounded-2xl"
      header={<Section.Header className="[&_*]:!normal-case">{t('social.addressBook.recent', 'Recent')}</Section.Header>}
      data-testid="recent-recipients"
    >
      {recipients.map((r) => {
        const name = r.label || (r.username ? `@${r.username}` : null)
        return (
          <Cell
            key={r.address}
            before={<PersonAvatar address={r.address} name={r.label || r.username} size={40} />}
            subtitle={name ? <span className="tabular font-mono text-ds-text-secondary">{shortAddress(r.address, 6, 6)}</span> : undefined}
            after={selected === r.address ? <Check className="size-5 text-ds-link" aria-label={t('social.addressBook.selected', 'Selected')} /> : undefined}
            onClick={() => {
              hapticSelection()
              onPick(r.address, r.username)
            }}
          >
            {name ?? <span className="tabular font-mono">{shortAddress(r.address, 6, 6)}</span>}
          </Cell>
        )
      })}
    </Section>
  )
}
