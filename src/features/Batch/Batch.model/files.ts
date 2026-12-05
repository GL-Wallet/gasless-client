// Files in and out of the batch screens. Reading: a single <input type=file>
// (works in every Telegram client for one CSV/TXT, BATCH-RESEARCH §c). Writing:
// Telegram's downloadFile (Bot API 8.0) needs an HTTPS URL served as an
// attachment, so it is used for the static template; generated reports go
// through a Blob link, with "copy as CSV" as the fallback where links can't save.
import { downloadFile } from '@/shared/lib/telegram'
import { SAMPLE_CSV, stripBom } from './parse'

export const TEMPLATE_NAME = 'gasless-batch-sample.csv'
/** The picker filter; iOS may grey files out with it, so the screen retries without it. */
export const FILE_ACCEPT = '.csv,.txt,.tsv,text/csv,text/plain,text/tab-separated-values'
/** 1 MB: far above 100 rows; anything bigger is not a payroll list. */
export const FILE_MAX_BYTES = 1_000_000

export class FileTooLarge extends Error {
  constructor() {
    super('File too large')
    this.name = 'FileTooLarge'
  }
}

export async function readTextFile(file: File): Promise<string> {
  if (file.size > FILE_MAX_BYTES)
    throw new FileTooLarge()
  const buf = await file.arrayBuffer()
  // UTF-8 first; Excel on Windows may save in cp1251/1252: fall back when UTF-8 is broken.
  const utf8 = new TextDecoder('utf-8').decode(buf)
  if (!utf8.includes('�'))
    return stripBom(utf8)
  try {
    return new TextDecoder('windows-1251').decode(buf)
  }
  catch {
    return stripBom(utf8)
  }
}

/** Saves text as a file through a Blob link. False where the WebView ignores it. */
export function saveTextFile(name: string, text: string, type = 'text/csv;charset=utf-8'): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    return true
  }
  catch {
    return false
  }
}

/** The sample file: Telegram's download popup when available, else a Blob link. */
export async function downloadTemplate(): Promise<void> {
  const url = new URL(`/${TEMPLATE_NAME}`, window.location.origin).toString()
  // The facade's downloadFile is guarded: it answers false instead of throwing.
  if (url.startsWith('https://') && await downloadFile(url, TEMPLATE_NAME))
    return
  saveTextFile(TEMPLATE_NAME, SAMPLE_CSV)
}
