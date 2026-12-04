import { axiosInstance } from '@/shared/lib/axios'
import { useQuery } from '@tanstack/react-query'

/** TRX a USDT transfer burns for bandwidth on top of the relay fee (same constant as Send). */
export const BANDWIDTH_TRX = 0.345
/** Fewer transfers than this left on TRX: the fuel card turns orange. */
export const FUEL_LOW = 3
/** The gauge is full at this many transfers. */
export const FUEL_FULL = 20

export interface FeeRange {
  minFee: number
  maxFee: number
  /** A plain TRC-20 transfer's network fee, without Gasless (TRX). */
  networkMinFee?: number
  networkMaxFee?: number
}

/** /fees/range, the same cached query as Send and Home's TRX notice. */
export function useFeeRange() {
  return useQuery({
    queryKey: ['fees-range', 'TRON', 'TRX'],
    queryFn: async () => {
      const { data } = await axiosInstance.get<FeeRange>('/fees/range', { params: { network: 'TRON', asset: 'TRX' } })
      return data
    },
    staleTime: 5 * 60 * 1000,
  })
}

/** TRX for one USDT transfer to an active wallet (one that already holds USDT): the server's minFee. */
export function feePerTransfer(range: Pick<FeeRange, 'minFee'>) {
  return range.minFee + BANDWIDTH_TRX
}

/** USDT transfers the TRX balance pays for, at the fee for an active recipient (owner, 2026-12-04). */
export function fuelTransfers(trx: number, range: Pick<FeeRange, 'minFee'>) {
  const perTransfer = feePerTransfer(range)
  return perTransfer > 0 ? Math.max(0, Math.floor(trx / perTransfer)) : 0
}

/**
 * Rewards are claimable: the server pays out only from its minimum (GET
 * /referral/limit), so a smaller reward is not a call to action on Home.
 */
export function claimableReward(reward: number | undefined, minimum: number | undefined): number | undefined {
  return reward !== undefined && minimum !== undefined && reward > 0 && reward >= minimum ? reward : undefined
}
