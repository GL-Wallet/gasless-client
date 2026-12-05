import type {
  ClaimRewardResponse,
  ExchangeInfoResponse,
  ExchangeResponse,
  FeeDepositAddressResponse,
  TransferInfoResponse,
  TransferResponse,
  TransferStatusResponse,
} from './types'
import type { UserData } from '@/entities/user'

import { axiosInstance } from '@/shared/lib/axios'

/** React Query passes `{ signal }`; reads forward it so leaving a screen aborts them. */
interface Abortable { signal?: AbortSignal }

export const api = {
  transfer: async <T>(id: string, data: T) =>
    (await axiosInstance.post(`/transfer/${id}`, data))
      .data as TransferResponse,

  /** Same relay endpoint without a Telegram user (plain web, spec 007). */
  transferAnonymous: async <T>(data: T) =>
    (await axiosInstance.post('/transfer', data)).data as TransferResponse,

  transferInfo: async (address: string, { signal }: Abortable = {}) =>
    (await axiosInstance.get(`/transfer/info/${address}`, { signal }))
      .data as TransferInfoResponse,

  /** Relay status of a txid this user sent (spec 009 §3); 404 for someone else's. */
  transferStatus: async (txid: string, { signal }: Abortable = {}) =>
    (await axiosInstance.get(`/transfer/status/${encodeURIComponent(txid)}`, { signal }))
      .data as TransferStatusResponse,

  exchange: async <T>(data: T) =>
    (await axiosInstance.post('/exchange', data)).data as ExchangeResponse,
  exchangeInfo: async ({ signal }: Abortable = {}) =>
    (await axiosInstance.get('/exchange/info', { signal })).data as ExchangeInfoResponse,

  updateUserLocale: async (data: { locale: string }) =>
    (await axiosInstance.patch('/user', data)).data,

  claimReward: async <T>(id: string, data: T) =>
    (await axiosInstance.post(`/referral/claim/${id}`, data))
      .data as ClaimRewardResponse,
  getTotalReward: async (id: string) =>
    (await axiosInstance.get(`/referral/rewards/${id}`)).data as number,
  getRewardLimit: async () =>
    (await axiosInstance.get(`/referral/limit`)).data as number,

  getReferrals: async (
    id: string,
    { page = 1, limit = 10 }: { page?: number, limit?: number } = {
      page: 1,
      limit: 10,
    },
  ) =>
    (
      await axiosInstance.get(`/referral/referrals/${id}`, {
        params: { page, limit },
      })
    ).data as UserData[],
  getReferralsCount: async (id: string) =>
    (await axiosInstance.get(`/referral/referrals/count/${id}`)).data as number,

  getEnergyRequirementsByAddress: async (address: string, { signal }: Abortable = {}) =>
    (await axiosInstance.get(`/energy/requirements/${address}`, { signal })).data as number,
  getEnergyCountByAddress: async (address: string, { signal }: Abortable = {}) =>
    (await axiosInstance.get(`/energy/count/${address}`, { signal })).data as number,

  getBankAddress: async ({ signal }: Abortable = {}) =>
    (await axiosInstance.get('/config/address', { signal })).data as string,

  /** Where the relay's TRX fee leg is sent (the bank address on staging/prod). */
  getFeeDepositAddress: async ({ signal }: Abortable = {}) =>
    (await axiosInstance.get('/fees/deposit-address', { signal, params: { network: 'TRON', asset: 'TRX' } })).data as FeeDepositAddressResponse,

  subscribe: async (address: string) =>
    (await axiosInstance.post('/bot/subscribe', { address })).data,
  unsubscribe: async (address: string) =>
    (await axiosInstance.post('/bot/unsubscribe', { address })).data,
  unsubscribeAll: async () =>
    (await axiosInstance.post('/bot/unsubscribe-all')).data,
}
