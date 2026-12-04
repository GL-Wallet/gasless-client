import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'

import type { Transaction, TrxResponse, UsdtResponse } from './types'
import { FULL_NODE, USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { TRONGRID_BASE_API_URL, TRONGRID_HEADERS } from '@/shared/constants'

import axios from 'axios'
import { extractTransactionData } from './utils'

function buildUrl(address: string, tokenType: AVAILABLE_TOKENS): string {
  const baseUrl = `${TRONGRID_BASE_API_URL}/accounts/${address}/transactions`
  return tokenType === 'USDT' ? `${baseUrl}/trc20` : baseUrl
}

export async function fetchTransactionList(
  address: string,
  tokenType: AVAILABLE_TOKENS,
  {
    limit,
    ...params
  }: {
    limit?: number
    only_confirmed?: boolean
    only_unconfirmed?: boolean
  } = { limit: 200 },
): Promise<Transaction[]> {
  const url = buildUrl(address, tokenType)
  const { data } = await axios.get<{ data: unknown }>(url, {
    headers: TRONGRID_HEADERS,
    params: {
      limit,
      ...params,
      // Without this filter any TRC-20 (including spam tokens) is listed as USDT.
      ...(tokenType === 'USDT' && { contract_address: USDT_CONTRACT_ADDRESS }),
    },
  })
  const transactions = data.data as (TrxResponse | UsdtResponse)[]

  return transactions
    .map(transaction => extractTransactionData(transaction))
    .filter(t => t !== null)
}

export interface TransactionPage {
  items: Transaction[]
  /** TronGrid cursor for the next page; undefined on the last page. */
  next?: string
}

/** One page of history, newest first. Pass `fingerprint` from the previous page for the next one. */
export async function fetchTransactionPage(
  address: string,
  tokenType: AVAILABLE_TOKENS,
  { limit = 20, fingerprint }: { limit?: number, fingerprint?: string } = {},
): Promise<TransactionPage> {
  const { data } = await axios.get<{ data: unknown, meta?: { fingerprint?: string } }>(buildUrl(address, tokenType), {
    headers: TRONGRID_HEADERS,
    params: {
      limit,
      ...(fingerprint && { fingerprint }),
      ...(tokenType === 'USDT' && { contract_address: USDT_CONTRACT_ADDRESS }),
    },
  })
  const raw = (data.data ?? []) as (TrxResponse | UsdtResponse)[]
  return {
    items: raw.map(extractTransactionData).filter(t => t !== null),
    // A short page is the last one, even if TronGrid sends a cursor.
    next: raw.length >= limit ? data.meta?.fingerprint : undefined,
  }
}

/**
 * On-chain state of a transaction, read from the full node (no keys needed).
 * - pending: not in a block yet (or not found yet: just broadcast).
 * - confirmed: in a block and executed successfully.
 * - failed: in a block, but execution failed (e.g. out of energy, reverted).
 */
export type OnChainStatus = 'pending' | 'confirmed' | 'failed'

export async function fetchTransactionStatus(txid: string): Promise<OnChainStatus> {
  const { data } = await axios.post<{
    blockNumber?: number
    result?: string
    receipt?: { result?: string }
  }>(`${FULL_NODE}/wallet/gettransactioninfobyid`, { value: txid }, { headers: TRONGRID_HEADERS })
  if (!data?.blockNumber)
    return 'pending'
  if (data.result === 'FAILED')
    return 'failed'
  // TRC-20 calls report the execution result; plain TRX transfers have none.
  if (data.receipt?.result && data.receipt.result !== 'SUCCESS')
    return 'failed'
  return 'confirmed'
}
