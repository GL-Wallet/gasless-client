import { axiosInstance } from '@/shared/lib/axios'

export type RejectedAddressReason = 'invalid' | 'unverified' | 'limit'

export interface NotificationSettings {
  writeAccess: boolean
  blocked: boolean
  incoming: boolean
  watchedAddresses: number
  addresses?: {
    accepted: string[]
    rejected: { address: string, reason: RejectedAddressReason }[]
    truncated: boolean
  }
}

export interface WriteAccessRequest {
  granted: boolean
  /** At most 5, active wallet first. */
  addresses: string[]
  /** address -> signMessageV2(ownershipMessage(address, telegramId)) by that address's key. */
  signatures: Record<string, string>
  /** Opt-in to "USDT arrived" alerts. Only true after an explicit tap on "Turn on". */
  incoming?: boolean
}

/** Exact message the backend verifies to prove the user owns `address`. */
export function ownershipMessage(address: string, telegramId: number | string): string {
  return `Gasless Wallet: send Telegram notifications for ${address} to user ${telegramId}`
}

/**
 * Tell the backend the user opted in to bot messages and which wallet addresses
 * (each with an ownership signature) to watch for incoming USDT.
 * Only called from the explicit "Turn on" action.
 * See gasless-server-prod docs/specs/002-notifications-analytics.md.
 */
export async function recordWriteAccess(data: WriteAccessRequest) {
  const response = await axiosInstance.post('/notifications/write-access', data)
  return response.data as NotificationSettings
}
