import { TRONGRID_TIMEOUT_MS, TRONWEB_TIMEOUT_MS } from '@/shared/lib/net/timeouts'
import axios from 'axios'
import { providers } from 'tronweb'

const API_KEY_HEADER = { 'TRON-PRO-API-KEY': import.meta.env.VITE_TRONGRID_API_KEY }

/** TronGrid (v1 API and full-node HTTP) for direct reads: the API key and a timeout. */
export const trongrid = axios.create({
  timeout: TRONGRID_TIMEOUT_MS,
  headers: API_KEY_HEADER,
})

/** A TronWeb node provider with an explicit timeout (no call may hang a screen). */
export function tronProvider(host: string) {
  return new providers.HttpProvider(host, TRONWEB_TIMEOUT_MS)
}
