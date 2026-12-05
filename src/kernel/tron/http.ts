/*
 * HTTP for the Tron reads that do not need TronWeb (TronGrid v1, full-node REST).
 *
 * It deliberately does not import `tronweb`: `entities/transaction` (eager on
 * Home) imports this module for `trongrid`, and a static `tronweb` import here
 * used to drag the whole 223 KB gzipped wallet kernel into the startup graph.
 * The TronWeb node provider lives in `./model/builders`, which is only reached
 * through `loadTron()` (see ./lazy.ts).
 */
import axios from 'axios'
import { TRONGRID_TIMEOUT_MS } from '@/shared/lib/net/timeouts'
import { TRON_NETWORK } from './config'

const API_KEY = import.meta.env.VITE_TRONGRID_API_KEY
/**
 * A local chain must not receive this header: TRE's CORS preflight allows only
 * `X-Requested-With, Content-Type, Accept`, so any other header is rejected by the browser before
 * the request is sent (the USDT balance then reads as 0). The key comes from `.env`, which Vite
 * loads in every mode, so an empty key alone is not enough — the local network has to be excluded.
 */
export const TRON_HEADERS: Record<string, string>
  = TRON_NETWORK !== 'local' && API_KEY ? { 'TRON-PRO-API-KEY': API_KEY } : {}

/** TronGrid (v1 API and full-node HTTP) for direct reads: the API key and a timeout. */
export const trongrid = axios.create({
  timeout: TRONGRID_TIMEOUT_MS,
  headers: TRON_HEADERS,
})
