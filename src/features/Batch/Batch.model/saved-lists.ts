// Saved payroll lists ("Save as payroll list", "Repeat"). No backend endpoint
// exists, so they live in Telegram CloudStorage: values are capped at 4096
// characters per key, so a list is split into chunks ("pl_<id>_<n>") with an
// index key ("pl_index"). A list that would need more than MAX_CHUNKS is refused
// with ListTooLarge instead of being cut.
import { cloudStorageService } from '@/kernel/cloud-storage'

export interface SavedListRow {
  address: string
  /** Canonical amount ("150.5"), parsed again through parseAmountUnits on load. */
  amount: string
  name?: string
  note?: string
}

export interface SavedList {
  id: string
  name: string
  savedAt: number
  rows: SavedListRow[]
}

export interface SavedListMeta { id: string, name: string, savedAt: number, count: number, chunks: number }

const INDEX_KEY = 'pl_index'
const CHUNK = 4000
const MAX_CHUNKS = 8
export const LIST_NAME_MAX = 40

export class ListTooLarge extends Error {
  constructor() {
    super('The list is too large to save in Telegram')
    this.name = 'ListTooLarge'
  }
}

const backend = () => cloudStorageService.backend

async function readIndex(): Promise<SavedListMeta[]> {
  const raw = await backend().getItem(INDEX_KEY)
  if (!raw)
    return []
  try {
    const parsed = JSON.parse(raw) as SavedListMeta[]
    return Array.isArray(parsed) ? parsed : []
  }
  catch {
    return []
  }
}

export async function listSavedLists(): Promise<SavedListMeta[]> {
  return (await readIndex()).sort((a, b) => b.savedAt - a.savedAt)
}

export function encodeChunks(list: SavedList): string[] {
  const json = JSON.stringify(list)
  const chunks: string[] = []
  for (let i = 0; i < json.length; i += CHUNK) chunks.push(json.slice(i, i + CHUNK))
  if (chunks.length > MAX_CHUNKS)
    throw new ListTooLarge()
  return chunks
}

export async function saveList(name: string, rows: SavedListRow[]): Promise<SavedListMeta> {
  const list: SavedList = { id: Date.now().toString(36), name: name.trim().slice(0, LIST_NAME_MAX), savedAt: Date.now(), rows }
  const chunks = encodeChunks(list)
  for (const [i, chunk] of chunks.entries()) {
    await backend().setItem(`pl_${list.id}_${i}`, chunk)
    // Money lists must read back whole: a silent CloudStorage failure is an error here.
    if (await backend().getItem(`pl_${list.id}_${i}`) !== chunk)
      throw new Error('Could not save the list to Telegram CloudStorage')
  }
  const meta: SavedListMeta = { id: list.id, name: list.name, savedAt: list.savedAt, count: rows.length, chunks: chunks.length }
  await backend().setItem(INDEX_KEY, JSON.stringify([...(await readIndex()).filter(m => m.id !== list.id), meta]))
  return meta
}

export async function loadList(meta: SavedListMeta): Promise<SavedList | null> {
  let json = ''
  for (let i = 0; i < meta.chunks; i++) {
    const part = await backend().getItem(`pl_${meta.id}_${i}`)
    if (!part)
      return null
    json += part
  }
  try {
    return JSON.parse(json) as SavedList
  }
  catch {
    return null
  }
}

export async function deleteList(meta: SavedListMeta): Promise<void> {
  await backend().setItem(INDEX_KEY, JSON.stringify((await readIndex()).filter(m => m.id !== meta.id)))
  for (let i = 0; i < meta.chunks; i++) await backend().deleteItem(`pl_${meta.id}_${i}`).catch(() => {})
}

/** Rows back to text the parser reads (semicolons, header), so a saved list is re-validated on load. */
export function listToText(rows: SavedListRow[]): string {
  const cell = (v: string) => v.replace(/[;\r\n]/g, ' ')
  return ['address;amount;name;note', ...rows.map(r => [r.address, r.amount, r.name ?? '', r.note ?? ''].map(cell).join(';'))].join('\n')
}
