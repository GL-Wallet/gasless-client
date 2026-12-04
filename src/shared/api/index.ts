import { watchAxios } from '@/shared/lib/net/connectivity'
import { installTimeouts } from '@/shared/lib/net/timeouts'

import { getInitDataRaw } from '@/shared/lib/telegram/launch'
import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

const initDataRaw = getInitDataRaw()

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    Authorization: `tma ${initDataRaw}`,
  },
})

// Reads time out after 20 s; money POSTs get >= 130 s (outcome unknown on expiry).
installTimeouts(api)
// Feeds the offline banner.
watchAxios(api)
