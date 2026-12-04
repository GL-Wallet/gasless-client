import { describe, expect, it } from 'vitest'
import { visiblePresets } from '../amount-chips'

describe('amount chips', () => {
  it('hides presets larger than what can be sent', () => {
    expect(visiblePresets(75)).toEqual([10, 50])
    expect(visiblePresets(100)).toEqual([10, 50, 100])
    expect(visiblePresets(5)).toEqual([])
  })
})
