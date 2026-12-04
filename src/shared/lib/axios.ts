import { fetchProbe, setConnectivityProbe, watchAxios } from '@/shared/lib/net/connectivity'
import { watchSession } from '@/shared/lib/net/session'
import { installTimeouts } from '@/shared/lib/net/timeouts'

import { getInitDataRaw } from '@/shared/lib/telegram/launch'
import axios from 'axios'

import { urlJoin } from '../utils/urlJoin'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

const initDataRaw = getInitDataRaw()

export const axiosInstance = axios.create({
  baseURL: urlJoin(API_BASE_URL, 'api'),
  headers: {
    Authorization: `tma ${initDataRaw}`,
  },
})

// Reads time out after 20 s; money POSTs get >= 130 s (outcome unknown on expiry).
installTimeouts(axiosInstance)
// Feeds the offline banner; while the server is unreachable, a cheap read re-checks it.
watchAxios(axiosInstance)
setConnectivityProbe(fetchProbe(urlJoin(API_BASE_URL, 'api', 'exchange', 'info')))
// A 401/403 UNAUTHORIZED (initData older than 24 h): stop calling, ask to reopen.
watchSession(axiosInstance)
