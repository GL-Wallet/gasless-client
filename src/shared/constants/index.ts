import { TRONGRID_V1_URL } from '@/kernel/tron/config'

// Mainnet in production builds; VITE_TRON_NETWORK (default shasta) in dev.
export const TRONGRID_BASE_API_URL = TRONGRID_V1_URL

// TronGrid answers keyless requests with 429, so every call must send the key.
export const TRONGRID_HEADERS = {
  'TRON-PRO-API-KEY': import.meta.env.VITE_TRONGRID_API_KEY,
}
