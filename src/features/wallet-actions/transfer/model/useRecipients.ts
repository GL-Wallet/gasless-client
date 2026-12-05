import type { RecentRecipient } from '@/features/social/model/address-book'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { fetchTransactionList } from '@/entities/transaction'
import { useWallet } from '@/entities/wallet'
import { mergeRecipients, useAddressBookStore } from '@/features/social/model/address-book'
import { api } from '@/kernel/api'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { navigateForward } from '@/shared/lib/motion'
import { retryReads } from '@/shared/lib/net/retry'
import { useSendDraft } from './send-draft'

export type { RecentRecipient }

/**
 * Recent recipients (outgoing USDT history, the exchange deposit address
 * excluded) merged with saved contacts from the address book (flag
 * addressBook). Newest first. `contacts` are the labelled entries, A to Z.
 */
export function useRecipients(limit = 8) {
  const wallet = useWallet()
  const addressBook = SHIPPED.addressBook
  const { entries, loaded, load } = useAddressBookStore()

  useEffect(() => {
    if (addressBook && !loaded)
      load().catch(() => {})
  }, [addressBook, loaded, load])

  const history = useQuery({
    queryKey: ['recent-recipients-history', wallet.address],
    queryFn: () => fetchTransactionList(wallet.address, AVAILABLE_TOKENS.USDT, { limit: 50 }),
    enabled: !!wallet.address,
    staleTime: 60_000,
    retry: false,
  })
  const { data: exchangeAddress } = useQuery({
    queryKey: ['bank-address'],
    queryFn: api.getBankAddress,
    staleTime: Infinity,
    retry: retryReads(1),
  })

  const saved = useMemo(() => (addressBook ? entries : []), [addressBook, entries])
  const recent = useMemo(() => {
    const rows = (history.data ?? []).filter(tx => tx.to !== exchangeAddress)
    return mergeRecipients(saved, rows, wallet.address, limit)
  }, [history.data, exchangeAddress, saved, wallet.address, limit])
  const contacts = useMemo(
    () => saved.filter(e => e.label).sort((a, b) => a.label!.localeCompare(b.label!)),
    [saved],
  )
  const labelOf = useCallback(
    (address: string) => saved.find(e => e.address === address)?.label,
    [saved],
  )

  return { recent, contacts, labelOf, isLoading: history.isLoading }
}

export interface SendPrefill {
  to?: string
  /** Contact name to show with the address. Display only: never trusted for the address. */
  label?: string
  token?: 'USDT' | 'TRX'
  /** Canonical amount ("12.5"), e.g. from a scanned tron: URI. */
  amount?: string
}

/**
 * Route to Send with a prefill. Home "Quick send" and "Scan" use it:
 * `/wallet-transfer?to=<address>&label=<name>` lands on the amount keypad with
 * the recipient set (Continue then goes straight to the confirm sheet).
 */
export function sendPath(prefill: SendPrefill = {}): string {
  const params = new URLSearchParams()
  if (prefill.to)
    params.set('to', prefill.to)
  if (prefill.label)
    params.set('label', prefill.label)
  if (prefill.amount)
    params.set('amount', prefill.amount)
  const base = prefill.token ? `${ROUTES.WALLET_TRANSFER}/${prefill.token}` : ROUTES.WALLET_TRANSFER
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

/**
 * For Home's "Quick send" row: the chips (recent + contacts) and an `open`
 * that starts a fresh Send with that recipient. Pair with `RecipientChip`.
 */
export function useQuickSend(limit = 8) {
  const { recent } = useRecipients(limit)
  const open = useCallback((r: Pick<RecentRecipient, 'address' | 'label' | 'username'>) => {
    useSendDraft.getState().reset({ input: r.address, label: r.label, username: r.username })
    navigateForward(sendPath({ to: r.address, label: r.label }))
  }, [])
  return { recipients: recent, open }
}
