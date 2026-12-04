import { describe, expect, it } from 'vitest'
import { detectSeparator, fixedUnits, flagRows, formatUnits, mergeDuplicates, parseAmountUnits, parseBatchText, SAMPLE_CSV, toCsv } from '../parse'

const BOM = '\uFEFF'
const NBSP = '\u00A0'
const ZWSP = '\u200B'
const A = 'TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit'
const B = 'THQbYWkPDChusW8gNSmrsHeM3Nd8NgrawJ'
const C = 'TNCn58hYvZN1hMw5vurCz3LvV6oA2JvPQZ'
const USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
/** A with one middle character changed: same shape, bad checksum. */
const A_TYPO = `${A.slice(0, 10)}${A[10] === 'a' ? 'b' : 'a'}${A.slice(11)}`

function units(text: string) {
  const r = parseAmountUnits(text)
  return 'units' in r ? r.units : r.error
}

describe('parseAmountUnits', () => {
  it.each([
    ['1', 1_000_000n],
    ['1.5', 1_500_000n],
    ['1,5', 1_500_000n],
    ['150,00', 150_000_000n],
    ['75.5', 75_500_000n],
    ['0.000001', 1n],
    ['1 234,56', 1_234_560_000n],
    ['1 234,56', 1_234_560_000n],
    ['1 234.56', 1_234_560_000n],
    ['1,234.56', 1_234_560_000n],
    ['1.234,56', 1_234_560_000n],
    ['1.234.567', 1_234_567_000_000n],
    ['1,234,567.5', 1_234_567_500_000n],
    ['1\'234.5', 1_234_500_000n],
    ['0.125', 125_000n],
    ['.5', 500_000n],
    ['5.', 5_000_000n],
    ['12 USDT', 12_000_000n],
    ['$12', 12_000_000n],
  ])('%s -> %s units', (text, expected) => {
    expect(units(text)).toBe(expected)
  })

  it.each([
    ['', 'amount_missing'],
    ['  ', 'amount_missing'],
    ['abc', 'amount_invalid'],
    ['1e3', 'amount_invalid'],
    ['0', 'amount_zero'],
    ['0,00', 'amount_zero'],
    ['-5', 'amount_zero'],
    ['−5', 'amount_zero'],
    ['1.0000001', 'amount_decimals'],
    ['1,23,4', 'amount_invalid'],
    ['1.2.3,4.5', 'amount_invalid'],
    ['1,234', 'amount_ambiguous'],
    ['1.500', 'amount_ambiguous'],
    ['99999999999', 'amount_too_big'],
  ])('%s is refused (%s)', (text, error) => {
    expect(units(text)).toBe(error)
  })

  it('round-trips every 6-decimal amount through formatUnits (random sample)', () => {
    let seed = 42
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
    for (let i = 0; i < 2000; i++) {
      const u = BigInt(Math.floor(rnd() * 1e12)) + 1n
      const text = formatUnits(u)
      expect(units(text)).toBe(u)
      // The same value with a comma decimal mark, unless it would be ambiguous.
      if (text.includes('.') && !/^[1-9]\d{0,2}\.\d{3}$/.test(text))
        expect(units(text.replace('.', ','))).toBe(u)
    }
  })
})

describe('detectSeparator', () => {
  it('prefers tab, then semicolon, then comma, then spaces', () => {
    expect(detectSeparator([`${A}\t5`])).toBe('tab')
    expect(detectSeparator([`${A};5,5`])).toBe('semicolon')
    expect(detectSeparator([`${A},5`])).toBe('comma')
    expect(detectSeparator([`${A} 12,50`])).toBe('space')
    expect(detectSeparator(['address,amount', `${A},5`])).toBe('comma')
  })
})

describe('parseBatchText', () => {
  it('reads the sample file: header, semicolons, comma decimals, names and notes', () => {
    const { rows, header, separator } = parseBatchText(SAMPLE_CSV)
    expect(header).toBe(true)
    expect(separator).toBe('semicolon')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ line: 2, address: A, units: 150_000_000n, name: 'Anna (design)', note: 'Nov invoice', errors: [] })
    expect(rows[1]).toMatchObject({ line: 3, address: B, units: 75_500_000n, name: 'Bob', note: 'bonus', errors: [] })
  })

  it('reads a paste from Sheets (tabs, CRLF, NBSP thousands, BOM)', () => {
    const { rows } = parseBatchText(`${BOM}${A}\t1${NBSP}000,50\tAnna\r\n${B}\t20\r\n`)
    expect(rows.map(r => [r.address, r.units, r.name])).toEqual([[A, 1_000_500_000n, 'Anna'], [B, 20_000_000n, undefined]])
  })

  it('reads Disperse style lines: space or "=" separated, names after the amount', () => {
    const { rows } = parseBatchText(`${A} 100\n${B}=50\n${C} 5.5 Carol Smith`)
    expect(rows.map(r => [r.units, r.name])).toEqual([[100_000_000n, undefined], [50_000_000n, undefined], [5_500_000n, 'Carol Smith']])
  })

  it('maps columns by header name in any order', () => {
    const { rows } = parseBatchText(`name,amount,address\nAnna,5,${A}`)
    expect(rows[0]).toMatchObject({ address: A, units: 5_000_000n, name: 'Anna' })
  })

  it('keeps quoted commas inside a cell', () => {
    const { rows } = parseBatchText(`address,amount,name\n${A},5,"Smith, Anna"`)
    expect(rows[0].name).toBe('Smith, Anna')
  })

  it('never drops a line: unreadable lines become error rows with their line number', () => {
    const text = `${A} 10\n\nhello world\n${A_TYPO} 5\n${B}\n${C} abc\n${USDT} 1\n${A} 0`
    const { rows } = parseBatchText(text, { contract: USDT })
    expect(rows.map(r => [r.line, r.errors])).toEqual([
      [1, []],
      [3, ['address_invalid', 'amount_invalid']],
      [4, ['address_invalid']],
      [5, ['amount_missing']],
      [6, ['amount_invalid']],
      [7, ['address_contract']],
      [8, ['amount_zero']],
    ])
  })

  it('treats a first row with an address-like token as data, not a header', () => {
    const { rows, header } = parseBatchText(`${A_TYPO} 5\n${B} 5`)
    expect(header).toBe(false)
    expect(rows).toHaveLength(2)
    expect(rows[0].errors).toEqual(['address_invalid'])
  })

  it('refuses the own address and over-long names and notes', () => {
    const { rows } = parseBatchText(`address;amount;name;note\n${A};1;${'n'.repeat(41)};${'x'.repeat(129)}`, { self: A })
    expect(rows[0].errors).toEqual(['address_self', 'name_long', 'note_long'])
  })

  it('strips invisible characters around addresses', () => {
    const { rows } = parseBatchText(`${ZWSP}${A}${ZWSP}\t5`)
    expect(rows[0]).toMatchObject({ address: A, errors: [] })
  })
})

describe('flagRows / mergeDuplicates', () => {
  it('flags duplicates, first-time recipients and lookalikes of known addresses', () => {
    const { rows } = parseBatchText(`${A} 1\n${A} 2\n${B} 3`)
    // C shares nothing; a known address with A's ends but another middle is a lookalike.
    const twin = `${A.slice(0, 4)}${'x'.repeat(26)}${A.slice(-4)}`
    const flags = flagRows(rows, [B, twin])
    expect(flags[0]).toMatchObject({ duplicate: true, isNew: true, lookalike: twin })
    expect(flags[2]).toMatchObject({ duplicate: false, isNew: false, lookalike: undefined })
  })

  it('merges duplicates by summing exact units', () => {
    const { rows } = parseBatchText(`${A} 1.1\n${B} 3\n${A} 2.2`)
    const merged = mergeDuplicates(rows)
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ address: A, units: 3_300_000n, amountText: '3.3' })
  })
})

describe('toCsv', () => {
  it('quotes cells with separators and starts with a BOM', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'q"']])).toBe(`${BOM}a,b\r\n"x,y","q"""\r\n`)
  })
})

describe('split amounts (review findings)', () => {
  it('refuses a comma-file amount that a comma split in two', () => {
    expect(parseBatchText(`${A},150,50\n${B},5`).rows[0].errors).toContain('amount_split')
    expect(parseBatchText(`address,amount\n${A},1,500\n${B},5`).rows[0].errors).toContain('amount_split')
  })

  it('refuses a space-file amount followed by a number instead of joining them', () => {
    expect(parseBatchText(`${A} 50 123`).rows[0].errors).toContain('amount_split')
    expect(parseBatchText(`${A} 1 234,56`).rows[0].errors).toContain('amount_split')
  })

  it('keeps names after the amount', () => {
    expect(parseBatchText(`${A} 5.5 Carol Smith`).rows[0]).toMatchObject({ units: 5_500_000n, name: 'Carol Smith', errors: [] })
  })

  it('reads back 6-decimal amounts that would otherwise be ambiguous', () => {
    expect(parseBatchText(`${A};${fixedUnits(1_234_000n)}`).rows[0]).toMatchObject({ units: 1_234_000n, errors: [] })
  })
})
