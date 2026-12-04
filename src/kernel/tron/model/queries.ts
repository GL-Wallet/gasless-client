import { TRONGRID_BASE_API_URL, TRONGRID_HEADERS } from '@/shared/constants'

import axios from 'axios'

export async function getTrxBalance(address: string): Promise<number> {
  try {
    const res = (
      await axios.get(`${TRONGRID_BASE_API_URL}/accounts/${address}`, {
        headers: TRONGRID_HEADERS,
      })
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
export async function isAccountActivated(address: string): Promise<boolean | undefined> {
  try {
    const response = await axios.get(`${TRONGRID_BASE_API_URL}/accounts/${address}`, {
      headers: TRONGRID_HEADERS,
    })
    const data = response.data?.data
    return Array.isArray(data) ? data.length > 0 : undefined
  }
  catch {
    return undefined
  }
}
