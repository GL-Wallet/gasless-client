import { axiosInstance } from '@/shared/lib/axios'
import { useQuery } from '@tanstack/react-query'

/** Response of the backend `GET /fees/range` (relay fee in TRX). */
export interface FeeRange {
  minFee: number
  maxFee: number
}

/**
 * Relay fee range: `minFee` when the recipient already holds USDT, `maxFee`
 * when it does not (an empty recipient costs about twice the energy).
 * Fetched as soon as the Send screen opens so the fee is visible before the
 * form is complete.
 */
export function useFeeRange() {
  return useQuery({
    queryKey: ['fees-range', 'TRON', 'TRX'],
    queryFn: async () => {
      const { data } = await axiosInstance.get<FeeRange>('/fees/range', {
        params: { network: 'TRON', asset: 'TRX' },
      })
      return data
    },
    staleTime: 5 * 60 * 1000,
  })
}
