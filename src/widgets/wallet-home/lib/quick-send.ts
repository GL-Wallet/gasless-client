import type { TransactionItem } from '@/entities/transaction'
import { isSentByWallet } from '@/entities/transaction'
import { useExchangeAddress, useRecentActivity } from '../model'

/** One person in the Quick send row and the Send hub's recent chips. */
export interface QuickRecipient {
  address: string
  /** Contact name from the address book, when known (proto/social-payments). */
  name?: string
}

export interface QuickRecipientsSource {
  recipients: QuickRecipient[]
  isLoading: boolean
}

function fromHistory(items: TransactionItem[] | undefined, me: string, exchange?: string): QuickRecipient[] {
  const seen = new Set<string>()
  for (const tx of items ?? []) {
    if (isSentByWallet(tx.from, me) && tx.to !== exchange)
      seen.add(tx.to)
  }
  return [...seen].slice(0, 8).map(address => ({ address }))
}

/**
 * Recipients for Quick send (spec 006). Today: unique addresses this wallet sent
 * to, newest first, exchange excluded. The address book (ui/send, from
 * proto/social-payments) replaces the body of this hook and keeps its shape,
 * adding names; the screens do not change.
 */
export function useQuickSendRecipients(walletAddress: string): QuickRecipientsSource {
  const exchange = useExchangeAddress()
  const recent = useRecentActivity(walletAddress, 30)
  return { recipients: fromHistory(recent.items, walletAddress, exchange), isLoading: recent.isLoading }
}
