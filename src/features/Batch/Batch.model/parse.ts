// Batch input parser (docs/design/system/BATCH-RESEARCH.md §d). Pure: no React, no network.
// Text in (a pasted sheet, a CSV/TXT file), one row per non-empty line out. A line
// that cannot be read becomes an ERROR row with its line number: nothing is dropped.
// Amounts are exact base units (bigint, 6 decimals), never floats.
import { isTronAddress as hasTronChecksum } from '@/shared/lib/tron-address'

const BOM = '\uFEFF'
export const USDT_DECIMALS = 6
export const UNITS_PER_USDT = 10n ** BigInt(USDT_DECIMALS)
export const NAME_MAX = 40
export const NOTE_MAX = 128
/** 1e9 USDT: far above any wallet, and still exact as a JS number of USDT. */
const MAX_UNITS = 10n ** 15n

export type Separator = 'tab' | 'semicolon' | 'comma' | 'space'

export type RowError
  = | 'address_missing'
    | 'address_invalid'
    | 'address_self'
    | 'address_contract'
    | 'amount_missing'
    | 'amount_invalid'
    | 'amount_zero'
    | 'amount_decimals'
    | 'amount_ambiguous'
    | 'amount_split'
    | 'amount_too_big'
    | 'name_long'
    | 'note_long'

export interface BatchRowInput {
  /** 1-based line number in the source text (0 for rows added by hand). */
  line: number
  address: string
  /** The amount as typed (after trimming). */
  amountText: string
  /** Base units, or null when the amount is unreadable. */
  units: bigint | null
  name?: string
  note?: string
  errors: RowError[]
}

export interface ParseResult {
  rows: BatchRowInput[]
  separator: Separator
  /** The first line was a header (address,amount,name,note) and is not a row. */
  header: boolean
}

export interface ParseOptions {
  /** The sender's own address: paying yourself is refused. */
  self?: string
  /** The USDT contract: sending to it burns the money. */
  contract?: string
}

/** Invisible characters a copy from a sheet or a chat can carry. */
const INVISIBLE = /[\u200B-\u200D⁠\uFEFF]/g
/** Spaces used as thousands separators: regular, NBSP, narrow NBSP, thin, figure, apostrophes. */
const GROUP_SPACES = /[\s'’]/g
const ADDRESS_LIKE = /^T[1-9A-HJ-NP-Za-km-z]{20,}$/
const HEADER_NAMES: Record<string, 'address' | 'amount' | 'name' | 'note'> = {
  'address': 'address',
  'wallet': 'address',
  'receiver': 'address',
  'recipient': 'address',
  'to': 'address',
  'адрес': 'address',
  'адреса': 'address',
  'amount': 'amount',
  'sum': 'amount',
  'value': 'amount',
  'usdt': 'amount',
  'сумма': 'amount',
  'сума': 'amount',
  'name': 'name',
  'имя': 'name',
  'ім\'я': 'name',
  'імя': 'name',
  'note': 'note',
  'memo': 'note',
  'comment': 'note',
  'remark': 'note',
  'комментарий': 'note',
  'коментар': 'note',
}

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text
}

function clean(cell: string): string {
  return cell.replace(INVISIBLE, '').trim().replace(/^"(.*)"$/s, '$1').replace(/""/g, '"').trim()
}

/**
 * Exact base units of a typed amount. Accepts "." or "," as the decimal mark,
 * spaces/NBSP/apostrophes and the other mark as thousands separators
 * ("1 234,56", "1,234.56", "1.234,56"). A lone separator is the decimal mark.
 */
export function parseAmountUnits(text: string): { units: bigint } | { error: Extract<RowError, `amount_${string}`> } {
  let s = text.replace(INVISIBLE, '').replace(GROUP_SPACES, '')
  if (!s)
    return { error: 'amount_missing' }
  if (/^[-−–]/.test(s))
    return { error: 'amount_zero' }
  s = s.replace(/^\+/, '').replace(/(usdt|\$)$/i, '').replace(/^\$/, '')
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s))
    return { error: 'amount_invalid' }
  const dots = s.split('.').length - 1
  const commas = s.split(',').length - 1
  let decimal: '.' | ',' | null = null
  if (dots && commas)
    decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','
  else if (dots === 1)
    decimal = '.'
  else if (commas === 1)
    decimal = ','
  const group = decimal === '.' ? ',' : decimal === ',' ? '.' : (dots ? '.' : ',')
  if (decimal && s.split(decimal).length - 1 > 1)
    return { error: 'amount_invalid' }
  let [int, frac = ''] = decimal ? s.split(decimal) : [s]
  // "1,234" or "1.500": a thousands group or 3 decimals? Money must not guess.
  if (decimal && dots + commas === 1 && frac.length === 3 && /^[1-9]\d{0,2}$/.test(int))
    return { error: 'amount_ambiguous' }
  // Thousands groups must be 3 digits after the first one ("1,23,4" is a typo, not 1234).
  if (int.includes(group)) {
    const parts = int.split(group)
    if (!parts[0] || parts.slice(1).some(p => p.length !== 3))
      return { error: 'amount_invalid' }
    int = parts.join('')
  }
  if (!int && !frac)
    return { error: 'amount_invalid' }
  if (/\D/.test(int) || /\D/.test(frac))
    return { error: 'amount_invalid' }
  if (frac.length > USDT_DECIMALS)
    return { error: 'amount_decimals' }
  const units = BigInt(int || '0') * UNITS_PER_USDT + BigInt((frac || '0').padEnd(USDT_DECIMALS, '0'))
  if (units <= 0n)
    return { error: 'amount_zero' }
  if (units > MAX_UNITS)
    return { error: 'amount_too_big' }
  return { units }
}

/** "1500000" units -> "1.5" (no grouping; the form the store and CSV take). */
export function formatUnits(units: bigint): string {
  const int = units / UNITS_PER_USDT
  const frac = (units % UNITS_PER_USDT).toString().padStart(USDT_DECIMALS, '0').replace(/0+$/, '')
  return frac ? `${int}.${frac}` : `${int}`
}

/** All 6 decimals ("1.234000"): what saved lists and repeats write, so the parser never finds them ambiguous. */
export function fixedUnits(units: bigint): string {
  return `${units / UNITS_PER_USDT}.${(units % UNITS_PER_USDT).toString().padStart(USDT_DECIMALS, '0')}`
}

/** USDT as a JS number for the existing batch store (exact up to 1e9 USDT). */
export function unitsToNumber(units: bigint): number {
  return Number(formatUnits(units))
}

export function isTronAddress(address: string): boolean {
  return address.length === 34 && address.startsWith('T') && hasTronChecksum(address)
}

function splitLine(line: string, sep: Separator): string[] {
  switch (sep) {
    case 'tab': return line.split('\t')
    case 'semicolon': return splitQuoted(line, ';')
    case 'comma': return splitQuoted(line, ',')
    case 'space': {
      // Disperse style: "address amount" or "address=amount"; the rest is the name.
      const trimmed = line.trim()
      const cut = trimmed.search(/[\s=:]/)
      if (cut < 0)
        return [trimmed]
      const head = trimmed.slice(0, cut)
      const tail = trimmed.slice(cut).replace(/^[\s=:]+/, '')
      if (!tail)
        return [head]
      // Address, amount, then the rest is the name. "1 234,56" splits here: validateLine flags it.
      const tokens = tail.split(/\s+/)
      const rest = tokens.slice(1).join(' ')
      return [head, tokens[0], ...(rest ? [rest] : [])]
    }
  }
}

/** CSV-style split that respects double quotes ("Anna, design"). */
function splitQuoted(line: string, sep: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '""'
        i++
        continue
      }
      quoted = !quoted
      cur += ch
    }
    else if (ch === sep && !quoted) {
      out.push(cur)
      cur = ''
    }
    else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

/**
 * The file's separator: tab, then semicolon, then comma, then spaces. A comma
 * only counts when it splits an address off (so "T… 12,50" stays a space file).
 */
export function detectSeparator(lines: string[]): Separator {
  const body = lines.filter(l => l.trim())
  if (body.some(l => l.includes('\t')))
    return 'tab'
  if (body.some(l => l.includes(';')))
    return 'semicolon'
  const commaSplits = body.filter((l) => {
    const first = clean(splitQuoted(l, ',')[0] ?? '')
    return l.includes(',') && (ADDRESS_LIKE.test(first) || first.toLowerCase() in HEADER_NAMES)
  }).length
  if (commaSplits > 0 && commaSplits >= body.length / 2)
    return 'comma'
  return 'space'
}

type Column = 'address' | 'amount' | 'name' | 'note'

/** A header names at least one known column and holds no address and no number. */
function headerColumns(cells: string[]): (Column | null)[] | null {
  const names = cells.map(c => clean(c).toLowerCase())
  if (names.some(n => ADDRESS_LIKE.test(n) || /\d/.test(n)))
    return null
  const cols = names.map(n => HEADER_NAMES[n] ?? null)
  return cols.includes('address') || cols.includes('amount') ? cols : null
}

export function validateRow(row: Omit<BatchRowInput, 'errors' | 'units'>, options: ParseOptions = {}): BatchRowInput {
  const errors: RowError[] = []
  const address = row.address.replace(INVISIBLE, '').trim()
  if (!address)
    errors.push('address_missing')
  else if (!isTronAddress(address))
    errors.push('address_invalid')
  else if (options.self && address === options.self)
    errors.push('address_self')
  else if (options.contract && address === options.contract)
    errors.push('address_contract')
  const amount = parseAmountUnits(row.amountText)
  if ('error' in amount)
    errors.push(amount.error)
  const name = row.name?.trim() || undefined
  const note = row.note?.trim() || undefined
  if (name && [...name].length > NAME_MAX)
    errors.push('name_long')
  if (note && [...note].length > NOTE_MAX)
    errors.push('note_long')
  return { line: row.line, address, amountText: row.amountText.trim(), units: 'units' in amount ? amount.units : null, name, note, errors }
}

export function parseBatchText(text: string, options: ParseOptions = {}): ParseResult {
  const lines = stripBom(text).split(/\r\n|\r|\n/)
  const separator = detectSeparator(lines)
  let columns: (Column | null)[] = ['address', 'amount', 'name', 'note']
  let header = false
  const rows: BatchRowInput[] = []
  lines.forEach((line, i) => {
    if (!line.replace(INVISIBLE, '').trim())
      return
    const cells = splitLine(line, separator)
    if (!header && rows.length === 0) {
      const named = headerColumns(cells)
      if (named) {
        header = true
        columns = named
        return
      }
    }
    const pick = (col: Column) => {
      const at = columns.indexOf(col)
      return at >= 0 && at < cells.length ? clean(cells[at]) : ''
    }
    // A space file puts everything after the amount into the name.
    const amountAt = columns.indexOf('amount')
    const next = amountAt >= 0 ? clean(cells[amountAt + 1] ?? '') : ''
    // A separator inside the amount ("150,50" in a comma file, "1 234" in a space file)
    // shows up as a digits-only cell after it, or as more cells than columns: never guess.
    const split = (separator !== 'tab' && separator !== 'semicolon' && /^\d+(?:[.,]\d+)?$/.test(next.split(/\s/)[0] ?? ''))
      || (separator === 'comma' && cells.length > columns.length)
    const row = validateRow({
      line: i + 1,
      address: pick('address'),
      amountText: pick('amount'),
      name: pick('name') || undefined,
      note: pick('note') || undefined,
    }, options)
    if (split && !row.errors.includes('amount_split'))
      row.errors.push('amount_split')
    rows.push(row)
  })
  return { rows, separator, header }
}

export interface RowFlags {
  /** Another row pays the same address. */
  duplicate: boolean
  /** Not in the address book or history. */
  isNew: boolean
  /** Looks like a known address (same first and last 4) but is not it: address poisoning. */
  lookalike?: string
}

/** List-level checks: duplicates, first-time recipients, lookalikes of known addresses. */
export function flagRows(rows: BatchRowInput[], known: Iterable<string>): RowFlags[] {
  const knownSet = new Set(known)
  const byEnds = new Map<string, string>()
  for (const a of knownSet) byEnds.set(`${a.slice(0, 4)}…${a.slice(-4)}`, a)
  const counts = new Map<string, number>()
  for (const r of rows) {
    if (r.address)
      counts.set(r.address, (counts.get(r.address) ?? 0) + 1)
  }
  return rows.map((r) => {
    const valid = !r.errors.some(e => e.startsWith('address_'))
    const twin = valid && !knownSet.has(r.address) ? byEnds.get(`${r.address.slice(0, 4)}…${r.address.slice(-4)}`) : undefined
    return {
      duplicate: !!r.address && (counts.get(r.address) ?? 0) > 1,
      isNew: valid && !knownSet.has(r.address),
      lookalike: twin,
    }
  })
}

/** One row per address: amounts summed, the first name and note kept. Error rows untouched. */
export function mergeDuplicates(rows: BatchRowInput[]): BatchRowInput[] {
  const out: BatchRowInput[] = []
  const at = new Map<string, number>()
  for (const r of rows) {
    const i = r.errors.length === 0 ? at.get(r.address) : undefined
    if (i === undefined) {
      if (r.errors.length === 0)
        at.set(r.address, out.length)
      out.push(r)
      continue
    }
    const prev = out[i]
    const units = (prev.units ?? 0n) + (r.units ?? 0n)
    out[i] = { ...prev, units, amountText: formatUnits(units), name: prev.name ?? r.name, note: prev.note ?? r.note }
  }
  return out
}

/** The sample file the "Download template" link serves (public/gasless-batch-sample.csv). */
export const SAMPLE_CSV = 'address;amount;name;note\r\nTV5R5JTud2iTkneKT8MFShxPGkRw5TaHit;150,00;Anna (design);Nov invoice\r\nTHQbYWkPDChusW8gNSmrsHeM3Nd8NgrawJ;75.5;Bob;bonus\r\n'

function csvCell(value: string): string {
  return /[",;\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** A CSV (comma, UTF-8 with BOM so Excel reads it) from a header and rows. */
export function toCsv(header: string[], rows: string[][]): string {
  return `${BOM}${[header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}
