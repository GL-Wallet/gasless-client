import type { TransactionItem } from '@/entities/transaction'

/**
 * The newest incoming transfer that was not in the previous history snapshot
 * and was not celebrated in this session. The first snapshot (`prevIds` null)
 * never celebrates: opening the app is not "money arrived".
 */
export function findArrival(
  prevIds: ReadonlySet<string> | null,
  items: readonly TransactionItem[],
  isIncoming: (tx: TransactionItem) => boolean,
  seen: ReadonlySet<string>,
): TransactionItem | undefined {
  if (!prevIds)
    return undefined
  return items.find(tx => !prevIds.has(tx.txid) && !seen.has(tx.txid) && isIncoming(tx))
}
