import { USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { trongrid } from '@/kernel/tron/http'
import { TRONGRID_BASE_API_URL } from '@/shared/constants'

export interface CheckChainState {
  /** Account exists on chain (activated by a TRX transfer). */
  exists: boolean
  trx: number
  /** TRX balance in sun (integer). Compare in sun, never in float TRX. */
  trxSun: number
  /** USDT in base units (6 decimals), as a string to avoid float rounding. */
  usdtUnits: string
  usdt: number
}

export async function getCheckChainState(address: string): Promise<CheckChainState> {
  // trongrid: the API key and a timeout (a dead node must not hang the claim screen).
  const { data } = await trongrid.get(`${TRONGRID_BASE_API_URL}/accounts/${address}`)
  const account = data?.data?.[0]
  if (!account)
    return { exists: false, trx: 0, trxSun: 0, usdtUnits: '0', usdt: 0 }
  const trc20 = (account.trc20 ?? []) as Record<string, string>[]
  const usdtUnits = trc20.find(t => t[USDT_CONTRACT_ADDRESS] !== undefined)?.[USDT_CONTRACT_ADDRESS] ?? '0'
  return {
    exists: true,
    trx: (account.balance ?? 0) / 1e6,
    trxSun: Number(account.balance ?? 0),
    usdtUnits,
    usdt: Number(usdtUnits) / 1e6,
  }
}
