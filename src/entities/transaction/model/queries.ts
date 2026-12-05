import type { Transaction, TrxResponse, UsdtResponse } from './types'

import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { FULL_NODE, USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { trongrid } from '@/kernel/tron/http'
import { TRONGRID_BASE_API_URL } from '@/shared/constants'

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
  signal?: AbortSignal,
): Promise<Transaction[]> {
  const url = buildUrl(address, tokenType)
  const { data } = await trongrid.get<{ data: unknown }>(url, {
    signal,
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
  { limit = 20, fingerprint, minTimestamp, maxTimestamp, signal }: { limit?: number, fingerprint?: string, minTimestamp?: number, maxTimestamp?: number, signal?: AbortSignal } = {},
): Promise<TransactionPage> {
  const { data } = await trongrid.get<{ data: unknown, meta?: { fingerprint?: string } }>(buildUrl(address, tokenType), {
    signal,
    params: {
      limit,
      ...(fingerprint && { fingerprint }),
      // A window around one timestamp: the relay fee leg of a send (fee-legs.ts).
      ...(minTimestamp !== undefined && { min_timestamp: minTimestamp }),
      ...(maxTimestamp !== undefined && { max_timestamp: maxTimestamp }),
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

export interface OnChainReceipt {
  status: OnChainStatus
  /** Total fee the sender paid, in sun (TRX burned for energy and bandwidth). Absent while pending or when free. */
  feeSun?: number
  block?: number
}

/** On-chain state plus the fee and block, from one full-node call. */
export async function fetchTransactionReceipt(txid: string, signal?: AbortSignal): Promise<OnChainReceipt> {
  const { data } = await trongrid.post<{
    blockNumber?: number
    fee?: number
    result?: string
    receipt?: { result?: string }
  }>(`${FULL_NODE}/wallet/gettransactioninfobyid`, { value: txid }, { signal })
  if (!data?.blockNumber)
    return { status: 'pending' }
  const fee = data.fee && data.fee > 0 ? data.fee : undefined
  // TRC-20 calls report the execution result; plain TRX transfers have none.
  const failed = data.result === 'FAILED' || (!!data.receipt?.result && data.receipt.result !== 'SUCCESS')
  return { status: failed ? 'failed' : 'confirmed', feeSun: fee, block: data.blockNumber }
}

export async function fetchTransactionStatus(txid: string, signal?: AbortSignal): Promise<OnChainStatus> {
  return (await fetchTransactionReceipt(txid, signal)).status
}
