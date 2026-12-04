// Remembers transfers sent in this session so the result page can offer
// "Share receipt" only for real transfers (not exchanges) and build a
// client-side fallback receipt if the backend is unavailable.
const KEY = 'gasless:sent-transfers'

export interface SentTransfer {
  txid: string
  to: string
  amount: number
  token: string
  at: number
  /** Network fee in TRX, when the sender knew it (display only). */
  fee?: number
}

function read(): SentTransfer[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as SentTransfer[]
  }
  catch {
    return []
  }
}

export function rememberSentTransfer(t: SentTransfer) {
  const list = [t, ...read().filter(x => x.txid !== t.txid)].slice(0, 20)
  sessionStorage.setItem(KEY, JSON.stringify(list))
}

export function findSentTransfer(txid: string): SentTransfer | undefined {
  return read().find(x => x.txid === txid)
}
