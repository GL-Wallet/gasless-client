import { TRONSCAN_BASE_URL } from '@/kernel/tron/config'

export const TransactionListDateOptions: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
}

export const TransactionDateOptions: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}

export const TRONSCAN_TRANSACTION_BASE_URL
  = `${TRONSCAN_BASE_URL}/#/transaction`
