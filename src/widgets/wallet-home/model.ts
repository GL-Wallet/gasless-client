/**
 * Non-visual parts of the Wallet-style screens (spec 005, skill gasless-ui):
 * token metadata, USD prices and formatting, dates, history queries.
 */
import type { TransactionItem, TransactionPage } from '@/entities/transaction'
import type { TFunction } from 'i18next'
import { fetchTransactionPage } from '@/entities/transaction'
import { api } from '@/kernel/api'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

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
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(value)
}

/** Token amount without trailing zeros ("250.5 USDT"), up to 4 decimals. */
export function formatToken(value: number, token: string, locale?: string) {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value)} ${token}`
}

/** USD per token. USDT is pegged; TRX from /exchange/info (rate = TRX per USDT). */
export function useUsdPrices(): Record<AVAILABLE_TOKENS, number | undefined> & { isLoading: boolean } {
  const { data, isLoading } = useQuery({
    queryKey: ['exchange-info'],
    queryFn: api.exchangeInfo,
    staleTime: 60_000,
    retry: 1,
  })
  return { USDT: 1, TRX: data?.rate ? 1 / data.rate : undefined, isLoading }
}

/** "Today at 11:08 AM", "Yesterday", "November 8 at 1:08 PM" (year only when not this year). */
export function formatWalletDate(ts: number, t: TFunction, locale?: string): string {
  const d = new Date(ts)
  const now = new Date()
  const time = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86_400_000)
  if (diff === 0)
    return t('wallet.date.today', { defaultValue: 'Today at {{time}}', time })
  if (diff === 1)
    return t('wallet.date.yesterday', 'Yesterday')
  const date = d.toLocaleDateString(locale, {
    month: 'long',
    day: 'numeric',
    ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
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
export function useRecentHistory(walletAddress: string, token: AVAILABLE_TOKENS, limit: number) {
  return useQuery({
    queryKey: ['history', walletAddress, token, 'recent', limit],
    queryFn: () => fetchTransactionPage(walletAddress, token, { limit: limit * 2 }),
    select: page => page.items.filter(isVisibleTx).slice(0, limit),
    retry: 1,
  })
}

const PAGE_SIZE = 20

/** Full history with TronGrid cursor paging ("Show more"). */
export function useHistoryPages(walletAddress: string, token: AVAILABLE_TOKENS) {
  return useInfiniteQuery({
    queryKey: ['history', walletAddress, token, 'pages'],
    queryFn: ({ pageParam }) => fetchTransactionPage(walletAddress, token, { limit: PAGE_SIZE, fingerprint: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: TransactionPage) => last.next,
    select: data => data.pages.flatMap(p => p.items).filter(isVisibleTx),
    retry: 1,
  })
}
