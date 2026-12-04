import { describe, expect, it } from 'vitest'
import { parseBatchText } from '../parse'
import { encodeChunks, ListTooLarge, listToText } from '../saved-lists'

const A = 'TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit'

describe('saved payroll lists', () => {
  it('splits a 100-row list into CloudStorage-sized chunks that join back', () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ address: A, amount: `${i + 1}.5`, name: `Person ${i}` }))
    const list = { id: 'x', name: 'Team', savedAt: 1, rows }
    const chunks = encodeChunks(list)
    expect(chunks.every(c => c.length <= 4000)).toBe(true)
    expect(JSON.parse(chunks.join(''))).toEqual(list)
  })

  it('refuses a list too large to store instead of cutting it', () => {
    const rows = Array.from({ length: 100 }, () => ({ address: A, amount: '1', note: 'n'.repeat(400) }))
    expect(() => encodeChunks({ id: 'x', name: 'Big', savedAt: 1, rows })).toThrow(ListTooLarge)
  })

  it('reloads through the parser with names, notes and exact amounts (separators in names are neutralised)', () => {
    const text = listToText([{ address: A, amount: '150.5', name: 'Anna; design', note: 'Nov' }])
    const { rows } = parseBatchText(text)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ address: A, units: 150_500_000n, name: 'Anna  design', note: 'Nov', errors: [] })
  })
})
