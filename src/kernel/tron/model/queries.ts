import { TRONGRID_BASE_API_URL } from '@/shared/constants'
import { trongrid } from '../http'

export async function getTrxBalance(address: string, signal?: AbortSignal): Promise<number> {
  try {
    const res = (
      await trongrid.get(`${TRONGRID_BASE_API_URL}/accounts/${address}`, { signal })
    ).data.data?.at(0)

    const trxBalance = res.balance / 1e6

    return trxBalance
  }
  catch {
    return 0
  }
}

/**
 * Whether the account exists on-chain. Sending TRX to an address that doesn't exist yet
 * activates it, which burns about 1.1 TRX (1 TRX activation + bandwidth) from the sender.
 * Returns undefined when TronGrid can't be reached (unknown, not "new").
 */
export async function isAccountActivated(address: string, signal?: AbortSignal): Promise<boolean | undefined> {
  try {
    const response = await trongrid.get(`${TRONGRID_BASE_API_URL}/accounts/${address}`, { signal })
    const data = response.data?.data
    return Array.isArray(data) ? data.length > 0 : undefined
  }
  catch {
    return undefined
  }
}
