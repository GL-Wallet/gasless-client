import { axiosInstance } from '@/shared/lib/axios'

export interface NotificationSettings {
  writeAccess: boolean
  blocked: boolean
  incoming: boolean
  watchedAddresses: number
}

/**
 * Tell the backend the bot may message this user (requestWriteAccess allowed, or
 * initData already allows it) and which wallet addresses to watch for incoming USDT.
 * See gasless-server-prod docs/specs/002-notifications-analytics.md.
 */
export async function recordWriteAccess(data: { granted: boolean, addresses: string[] }) {
  const response = await axiosInstance.post('/notifications/write-access', data)
  return response.data as NotificationSettings
}
