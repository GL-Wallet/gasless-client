import { axiosInstance } from '@/shared/lib/axios'

export interface PaymentRequest {
  id: string
  /** null: an open request, the payer chooses the amount. */
  amount: number | null
  /** null once the request expired (the server hides who asked and where to pay). */
  address: string | null
  note: string | null
  /** An @username, or null (never a first name). */
  requesterName: string | null
  expired: boolean
  createdAt: string
  /** Not sent by the proto backend yet (spec 016 backend note); shown when present. */
  expiresAt?: string
}

export interface CreatedPaymentRequest {
  id: string
  /** null: an open request, the payer chooses the amount. */
  amount: number | null
  address: string
  note: string | null
  link: string | null
  preparedMessageId: string | null
  expiresAt: string
}

export interface Receipt {
  preparedMessageId: string | null
  text: string
  tronscanUrl: string
  amount: number
  from: string
  to: string
}

export interface DirectoryMe {
  findable: boolean
  username: string | null
  address: string | null
}

export interface IncomingInvite {
  inviterName: string | null
  createdAt: string
}

/** A Telegram @username (5 to 32 characters): the only requester name the payer sees. */
const USERNAME = /^@\w{5,32}$/

/**
 * Defence in depth against a spoofed requester: the server sends an @username
 * or null; anything else (a first name, an old server) shows as no name.
 */
export function normaliseRequest(request: PaymentRequest): PaymentRequest {
  const name = typeof request.requesterName === 'string' ? request.requesterName.trim() : null
  return { ...request, requesterName: name && USERNAME.test(name) ? name : null }
}

export const socialApi = {
  createRequest: async (data: { amount?: number, address: string, note?: string }) =>
    (await axiosInstance.post('/social/requests', data)).data as CreatedPaymentRequest,
  getRequest: async (id: string) =>
    normaliseRequest((await axiosInstance.get(`/social/requests/${encodeURIComponent(id)}`)).data as PaymentRequest),

  createReceipt: async (txid: string) =>
    (await axiosInstance.post('/social/receipts', { txid })).data as Receipt,

  getDirectoryMe: async () =>
    (await axiosInstance.get('/social/directory/me')).data as DirectoryMe,
  setDirectory: async (data: { findable: boolean, address?: string }) =>
    (await axiosInstance.put('/social/directory', data)).data as DirectoryMe,
  lookupUsername: async (username: string) =>
    (await axiosInstance.get(`/social/directory/lookup/${encodeURIComponent(username)}`))
      .data as { username: string, address: string },

  createInvite: async (username: string) =>
    (await axiosInstance.post('/social/invites', { username })).data as {
      link: string | null
      preparedMessageId: string | null
    },
  getIncomingInvites: async () =>
    (await axiosInstance.get('/social/invites/incoming')).data as IncomingInvite[],
}
