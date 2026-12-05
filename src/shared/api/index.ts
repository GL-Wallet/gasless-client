import axios from 'axios'
import { watchAxios } from '@/shared/lib/net/connectivity'
import { watchSession } from '@/shared/lib/net/session'

import { installTimeouts } from '@/shared/lib/net/timeouts'
import { getInitDataRaw } from '@/shared/lib/telegram/launch'
import { urlJoin } from '@/shared/utils/urlJoin'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

const initDataRaw = getInitDataRaw()

export const api = axios.create({
  baseURL: urlJoin(API_BASE_URL, 'api'),
  headers: {
    Authorization: `tma ${initDataRaw}`,
  },
})

// Reads time out after 20 s; money POSTs get >= 130 s (outcome unknown on expiry).
installTimeouts(api)
// Feeds the offline banner.
watchAxios(api)
// A 401/403 UNAUTHORIZED (initData older than 24 h): stop calling, ask to reopen.
watchSession(api)
