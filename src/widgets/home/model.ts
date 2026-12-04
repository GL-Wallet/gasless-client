import type { Wallet } from '@/entities/wallet'
import type { WalletOrigin } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { axiosInstance } from '@/shared/lib/axios'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

export type ReceiveSource = 'home' | 'empty_state'

export function receivePath(source: ReceiveSource) {
  // The post-setup Receive route doubles as the Receive page.
  return `${ROUTES.WALLET_CREATION_SUCCESS}?source=${source}`
}

/** TRX left after a USDT transfer's bandwidth (same constant as Send). */
const BANDWIDTH_COST = 0.345

/**
 * Relay fee range in TRX. Same query key as the Send screen's fee hook, so
 * both share one cached request.
 */
function useRelayFeeRange() {
  return useQuery({
    queryKey: ['fees-range', 'TRON', 'TRX'],
    queryFn: async () => {
      const { data } = await axiosInstance.get<{ minFee: number, maxFee: number }>(
        '/fees/range',
        { params: { network: 'TRON', asset: 'TRX' } },
      )
      return data
    },
    staleTime: 5 * 60 * 1000,
  })
}

export interface HomeBalanceState {
  isEmpty: boolean
  /** USDT is there but TRX does not cover even the cheapest transfer. */
  needsTrx: boolean
  /** TRX needed for the cheapest transfer, when known. */
  minTrx?: number
}

export function useHomeBalanceState(wallet: Wallet): HomeBalanceState {
  const { data: feeRange } = useRelayFeeRange()
  const { USDT, TRX } = wallet.balances

  const minTrx = feeRange ? feeRange.minFee + BANDWIDTH_COST : undefined

  return {
    isEmpty: USDT === 0 && TRX === 0,
    // Unknown fee: do not claim TRX is needed.
    needsTrx: USDT > 0 && minTrx !== undefined && TRX < minTrx,
    minTrx,
  }
}

/**
 * Fires deposit_detected once per token when a balance goes from 0 to > 0.
 * For an imported wallet the first fetch only sets the baseline: its
 * stored 0 was never fetched, so funds it already had are not a deposit.
 */
export function useDepositDetection(
  wallet: Wallet,
  origin: WalletOrigin | undefined,
  originKnown: boolean,
  fetchCount: number,
) {
  const baseline = useRef<{ address: string, balances: Wallet['balances'], fetched: boolean } | null>(null)

  useEffect(() => {
    if (!originKnown)
      return
    const prev = baseline.current
    const current = { address: wallet.address, balances: wallet.balances }

    if (!prev || prev.address !== current.address) {
      baseline.current = { ...current, fetched: false }
      return
    }
    if (fetchCount === 0)
      return

    const trustPrev = prev.fetched || origin !== 'imported'
    if (trustPrev) {
      for (const token of ['USDT', 'TRX'] as const) {
        if (prev.balances[token] === 0 && current.balances[token] > 0)
          track('deposit_detected', { token })
      }
    }
    baseline.current = { ...current, fetched: true }
  }, [wallet.address, wallet.balances, origin, originKnown, fetchCount])
}
