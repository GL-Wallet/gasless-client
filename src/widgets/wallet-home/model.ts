import type { TFunction } from 'i18next'
import type { ServiceAddresses } from './fee-legs'
/**
 * Non-visual parts of the Wallet-style screens (spec 005, skill gasless-ui):
 * token metadata, USD prices and formatting, dates, history queries.
 */
import type { TransactionItem, TransactionPage } from '@/entities/transaction'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { fetchTransactionPage, isSentByWallet } from '@/entities/transaction'
import { api } from '@/kernel/api'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { dateTimeFormat, numberFormat } from '@/shared/lib/intl'
import { retryReads } from '@/shared/lib/net/retry'
import { useFeeRange } from './blocks'
import { EXCHANGE_PAIR_WINDOW_MS, findFeeLeg, isGaslessSend, markFeeLegs } from './fee-legs'

/** Home and asset-page names (Walt says "Dollars" for its USD stablecoin). */
export const HOME_NAME: Record<AVAILABLE_TOKENS, string> = { USDT: 'Dollars', TRX: 'TRON' }

export const TOKENS: Record<AVAILABLE_TOKENS, { name: string, icon: string }> = {
  USDT: { name: 'Tether USD', icon: '/icons/usdt.png' },
  TRX: { name: 'TRON', icon: '/icons/tron.png' },
}

/** `usdt` / `USDT` / `Usdt` -> USDT; anything else -> undefined. */
export function parseToken(raw: string | undefined): AVAILABLE_TOKENS | undefined {
  const upper = raw?.toUpperCase()
  return (Object.values(AVAILABLE_TOKENS) as string[]).includes(upper ?? '')
    ? upper as AVAILABLE_TOKENS
    : undefined
}

/** Whole dollars without cents ("$250"), otherwise always two decimals ("$250.50"). */
export function moneyDigits(value: number) {
  return Math.round(value * 100) % 100 === 0 ? 0 : 2
}

export function formatUsd(value: number, locale?: string) {
  const d = moneyDigits(value)
  return numberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(value)
}

/** Unit price of a token: "$1.00", "$0.2764" (4 decimals under a dollar). */
export function formatUnitPrice(value: number, locale?: string) {
  return numberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: value < 1 ? 4 : 2 }).format(value)
}

/** Token amount without trailing zeros ("250.5 USDT"), up to 4 decimals. */
export function formatToken(value: number, token: string, locale?: string) {
  return `${numberFormat(locale, { maximumFractionDigits: 4 }).format(value)} ${token}`
}

/** USD per token. USDT is pegged; TRX from /exchange/info (rate = TRX per USDT). */
export function useUsdPrices(): Record<AVAILABLE_TOKENS, number | undefined> & { isLoading: boolean } {
  const { data, isLoading } = useQuery({
    queryKey: ['exchange-info'],
    queryFn: api.exchangeInfo,
    staleTime: 60_000,
    retry: retryReads(1),
  })
  return { USDT: 1, TRX: data?.rate ? 1 / data.rate : undefined, isLoading }
}

/** "Today at 11:08 AM", "Yesterday", "November 8 at 1:08 PM" (year only when not this year). */
export function formatWalletDate(ts: number, t: TFunction, locale?: string): string {
  const d = new Date(ts)
  const now = new Date()
  const time = dateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(d)
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86_400_000)
  if (diff === 0)
    return t('wallet.date.today', { defaultValue: 'Today at {{time}}', time })
  if (diff === 1)
    return t('wallet.date.yesterday', 'Yesterday')
  const date = dateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  }).format(d)
  return t('wallet.date.dayAt', { defaultValue: '{{date}} at {{time}}', date, time })
}

/** Shared-element name: the coin icon morphs from the Home card into the asset detail header. */
export function coinTransitionName(token: AVAILABLE_TOKENS) {
  return { viewTransitionName: `coin-${token.toLowerCase()}` }
}

/** Dust and spam (0.000001 USDT "address poisoning" transfers) are hidden. */
export function isVisibleTx(tx: TransactionItem) {
  return tx.amount > 0.0001
}

/** Latest transactions for the Home preview. */
function recentHistoryQuery(walletAddress: string, token: AVAILABLE_TOKENS, limit: number) {
  return {
    queryKey: ['history', walletAddress, token, 'recent', limit],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchTransactionPage(walletAddress, token, { limit: limit * 2, signal }),
    retry: retryReads(1),
  }
}

/**
 * Module scope on purpose: React Query re-runs `select` whenever its identity
 * changes, and a fresh arrow per render made every observer of this query rebuild
 * its array on every render of every caller (three callers on Home, each with a
 * 60-row page). It then re-notified its subscribers with a "new" value.
 */
function selectVisible(page: TransactionPage) {
  return page.items.filter(isVisibleTx)
}

export function useRecentHistory(walletAddress: string, token: AVAILABLE_TOKENS, limit: number) {
  const recent = useQuery({
    ...recentHistoryQuery(walletAddress, token, limit),
    select: selectVisible,
  })
  const exchangeAddress = useExchangeAddress()
  const feeAddress = useFeeAddress()
  const range = useFeeRange().data
  // A TRX history alone cannot tell a relay fee from an exchange: ask for the USDT
  // side it pairs with (the same cached query Home and Activity already use).
  const usdt = useQuery({
    ...recentHistoryQuery(walletAddress, AVAILABLE_TOKENS.USDT, limit),
    select: selectVisible,
    enabled: token === AVAILABLE_TOKENS.TRX,
  })
  const data = useMemo(() => {
    const own = recent.data
    if (!own)
      return undefined
    if (token !== AVAILABLE_TOKENS.TRX || !usdt.data || !range)
      return own.slice(0, limit)
    // Marked, not dropped (forensic #4): the fee leg keeps its own row, labelled
    // "Network fee". The list is fetched at 2x, so the fee row costs no other row.
    return markFeeLegs(own, walletAddress, serviceAddresses(exchangeAddress, feeAddress), range, [...own, ...usdt.data]).slice(0, limit)
  }, [recent.data, usdt.data, token, range, walletAddress, exchangeAddress, feeAddress, limit])
  return { ...recent, data }
}

/** Rows on the asset page (AssetDetail MINI_ROWS). */
export const ASSET_HISTORY_ROWS = 5

/**
 * Warms the asset pages' history while Home is idle (owner bug: the asset page "jumps"
 * when its history arrives after the push): the page then opens with its rows.
 *
 * Only a query with no data at all is warmed. Home invalidates `['history', address]`
 * on every mount and every 20 s poll, which marks these (inactive) queries stale: a
 * blind `prefetchQuery` then refetched two 20-row pages on every return to Home, for
 * a page the user may never open. With data present the asset page paints its rows
 * from cache at once and refreshes them itself, so the warm-up has nothing to add.
 */
export function usePrefetchAssetHistory(walletAddress: string | undefined) {
  const client = useQueryClient()
  useEffect(() => {
    if (!walletAddress)
      return
    const run = () => {
      for (const token of Object.keys(TOKENS) as AVAILABLE_TOKENS[]) {
        const query = recentHistoryQuery(walletAddress, token, ASSET_HISTORY_ROWS)
        if (client.getQueryData(query.queryKey) !== undefined)
          continue
        // Fresh for 30 s: a tab return to Home does not fetch it again.
        void client.prefetchQuery({ ...query, staleTime: 30_000 })
      }
    }
    const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    const id = idle ? idle(run, { timeout: 2000 }) : window.setTimeout(run, 1200)
    return () => {
      const cancel = (window as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
      if (idle && cancel)
        cancel(id)
      else
        window.clearTimeout(id)
    }
  }, [client, walletAddress])
}

/**
 * Newest first, then by tx id: rows with the same timestamp (a USDT and a TRX transfer in
 * one block) keep one order whichever query answers first (owner: rows "redraw").
 */
function newestFirst(a: TransactionItem, b: TransactionItem) {
  return b.timestamp - a.timestamp || (a.txid < b.txid ? -1 : a.txid > b.txid ? 1 : 0)
}

const PAGE_SIZE = 20

/** Module scope: a stable `select` (see `selectVisible`). */
function selectHistoryPages(data: { pages: TransactionPage[] }) {
  return data.pages.flatMap(p => p.items).filter(isVisibleTx)
}

/** Full history with TronGrid cursor paging ("Show more"). */
export function useHistoryPages(walletAddress: string, token: AVAILABLE_TOKENS) {
  return useInfiniteQuery({
    queryKey: ['history', walletAddress, token, 'pages'],
    queryFn: ({ pageParam, signal }) => fetchTransactionPage(walletAddress, token, { limit: PAGE_SIZE, fingerprint: pageParam, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: TransactionPage) => last.next,
    select: selectHistoryPages,
    retry: retryReads(1),
  })
}

/** The exchange service's address: transfers to or from it are exchanges. */
export function useExchangeAddress() {
  return useQuery({
    queryKey: ['bank-address'],
    queryFn: api.getBankAddress,
    staleTime: Infinity,
    retry: retryReads(1),
  }).data
}

/** The relay fee deposit; the same address as the bank on staging/prod. */
export function useFeeAddress() {
  return useQuery({
    queryKey: ['fee-address'],
    queryFn: api.getFeeDepositAddress,
    staleTime: Infinity,
    retry: retryReads(1),
  }).data?.address
}

function serviceAddresses(exchangeAddress: string | undefined, feeAddress: string | undefined): ServiceAddresses {
  return { exchange: exchangeAddress, fee: feeAddress ?? exchangeAddress }
}

export type ActivityFilter = 'all' | 'sent' | 'received' | 'exchange'

/**
 * USDT and TRX history merged, newest first, with paging on both streams.
 * Rows older than the oldest loaded row of a stream that has more pages are
 * held back, so "Show more" never inserts rows above ones already shown.
 */
/**
 * Module scope (see `selectVisible`): a stable `select` keeps `data` identities
 * stable between renders, which is what lets `useActivity`'s merge memo hold.
 */
function selectActivityPage(data: { pages: TransactionPage[] }) {
  const raw = data.pages.flatMap(p => p.items)
  return { items: raw.filter(isVisibleTx), oldest: raw.at(-1)?.timestamp }
}

function useActivityStream(walletAddress: string, token: AVAILABLE_TOKENS) {
  // Same cache as useHistoryPages; this observer also keeps the oldest raw row
  // (before the dust filter), so a page of dust still moves the cutoff.
  return useInfiniteQuery({
    queryKey: ['history', walletAddress, token, 'pages'],
    queryFn: ({ pageParam, signal }) => fetchTransactionPage(walletAddress, token, { limit: PAGE_SIZE, fingerprint: pageParam, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: TransactionPage) => last.next,
    select: selectActivityPage,
    retry: retryReads(1),
  })
}

export function useActivity(walletAddress: string) {
  const usdt = useActivityStream(walletAddress, AVAILABLE_TOKENS.USDT)
  const trx = useActivityStream(walletAddress, AVAILABLE_TOKENS.TRX)
  const exchangeAddress = useExchangeAddress()
  const feeAddress = useFeeAddress()
  const range = useFeeRange().data
  const streams = [usdt, trx]
  const cutoff = Math.max(0, ...streams
    .filter(s => s.hasNextPage && s.data?.oldest !== undefined)
    .map(s => s.data!.oldest!))
  // Merge + mark in ONE memo: `markFeeLegs` (an O(sends × legs) pairing) used to run
  // on every render of the page, because the merge it depends on was rebuilt outside
  // the memo — every keystroke in the search field re-paired the whole list.
  const items = useMemo(() => {
    const merged = streams.some(s => s.data)
      ? streams.flatMap(s => s.data?.items ?? []).filter(tx => tx.timestamp >= cutoff).sort(newestFirst)
      : undefined
    // The full list keeps the fee leg (labelled "Network fee"), it only marks it:
    // one row, no duplicated totals (forensic #4).
    return merged && range ? markFeeLegs(merged, walletAddress, serviceAddresses(exchangeAddress, feeAddress), range) : merged
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `streams` is rebuilt per render; its two data arrays are the inputs
  }, [usdt.data, trx.data, usdt.hasNextPage, trx.hasNextPage, cutoff, range, walletAddress, exchangeAddress, feeAddress])
  return {
    items,
    isLoading: streams.some(s => s.isLoading),
    isError: streams.every(s => s.isError),
    /** One stream (USDT or TRX) failed on its first page: the list is incomplete. */
    isPartialError: streams.some(s => s.isError && !s.data),
    hasNextPage: streams.some(s => s.hasNextPage),
    isFetchingNextPage: streams.some(s => s.isFetchingNextPage),
    /** The last "next page" call failed: show a Retry row, never retry in a loop. */
    isFetchNextPageError: streams.some(s => s.isFetchNextPageError),
    fetchNextPage: () => streams.filter(s => s.hasNextPage).forEach(s => void s.fetchNextPage()),
    refetch: () => streams.forEach(s => void s.refetch()),
  }
}

/** Latest USDT and TRX transactions together, for the Home preview. */
export function useRecentActivity(walletAddress: string, limit: number) {
  const usdt = useRecentHistory(walletAddress, AVAILABLE_TOKENS.USDT, limit)
  const trx = useRecentHistory(walletAddress, AVAILABLE_TOKENS.TRX, limit)
  // Memoised: Home asks for this list three times (arrival detection, the blocks
  // order, the teaser) and every one of them used to sort+spread a fresh array on
  // every render, which re-rendered HomeRecent's rows and its per-row status queries.
  const items = useMemo(
    () => (usdt.data || trx.data ? [...(usdt.data ?? []), ...(trx.data ?? [])].sort(newestFirst).slice(0, limit) : undefined),
    [usdt.data, trx.data, limit],
  )
  return {
    items,
    isLoading: usdt.isLoading || trx.isLoading,
    // A background refetch is not an empty list: HomeRecent holds its height on this
    // (be77dc8, the "list blink" coming back from a send).
    isFetching: usdt.isFetching || trx.isFetching,
    isError: usdt.isError && trx.isError,
    refetch: () => {
      void usdt.refetch()
      void trx.refetch()
    },
  }
}

/**
 * Who a history row is with, and what kind it is (Exchange, Sent, Received).
 *
 * A relay FEE LEG is never an exchange (forensic #4: "Gasless exchange −3.5 TRX"):
 * its counterparty IS the service, but it pays for a send instead of swapping
 * tokens. The model marks it from the pairing helpers in fee-legs.ts (a small TRX
 * transfer to the service next to an outgoing USDT send, with no service payout
 * back), and this function trusts only that marker.
 */
export function classifyTx(tx: TransactionItem, address: string, exchangeAddress?: string) {
  const sent = isSentByWallet(tx.from, address)
  const counterparty = sent ? tx.to : tx.from
  const isFeeLeg = tx.feeLeg === true
  const isExchange = !isFeeLeg && !!exchangeAddress && counterparty === exchangeAddress
  return { sent, counterparty, isExchange, isFeeLeg }
}

/**
 * Everything the pairing needs around one transfer: the TRX legs AND the USDT
 * sends. Exclusivity ("one leg pays one send") can only be decided when the other
 * sends are in the pool — a TRX-only page always looked like the sending transfer
 * was the only one, which is how a neighbour's fee got attributed (review 2,
 * 2026-12-05, P0).
 */
async function fetchFeeCandidates(walletAddress: string, timestamp: number, signal: AbortSignal) {
  const window = {
    limit: 50,
    minTimestamp: timestamp - EXCHANGE_PAIR_WINDOW_MS,
    maxTimestamp: timestamp + EXCHANGE_PAIR_WINDOW_MS,
    signal,
  }
  const [trx, usdt] = await Promise.all([
    fetchTransactionPage(walletAddress, AVAILABLE_TOKENS.TRX, window),
    fetchTransactionPage(walletAddress, AVAILABLE_TOKENS.USDT, window),
  ])
  const seen = new Set<string>()
  const items = [...trx.items, ...usdt.items].filter((tx) => {
    if (seen.has(tx.txid))
      return false
    seen.add(tx.txid)
    return true
  })
  return { items }
}

/**
 * The fee leg of one gasless USDT send, read from the chain around its timestamp.
 * `enabled` is false when the receipt already knows the fee (a plain TRX transfer)
 * or the row is not a send, so the full node stays the first choice.
 */
export function useFeeLegFor(
  tx: TransactionItem | null,
  walletAddress: string,
  exchangeAddress?: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const feeAddress = useFeeAddress()
  const rangeQuery = useFeeRange()
  const range = rangeQuery.data
  const service = serviceAddresses(exchangeAddress, feeAddress)
  const send = enabled && !!tx && isGaslessSend(tx, walletAddress, service)
  const query = useQuery({
    queryKey: ['fee-leg', walletAddress, tx?.txid],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchFeeCandidates(walletAddress, tx!.timestamp, signal),
    enabled: send && !!range,
    staleTime: 60_000,
    retry: retryReads(1),
  })
  return {
    fee: send && tx && range && query.data ? findFeeLeg(tx, query.data.items, walletAddress, service, range) : undefined,
    isLoading: send && !query.isError && (rangeQuery.isLoading || query.isLoading),
    isError: send && (rangeQuery.isError || query.isError),
  }
}
