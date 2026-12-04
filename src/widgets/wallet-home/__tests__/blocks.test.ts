import { describe, expect, it } from 'vitest'
import { claimableReward, fuelTransfers } from '../blocks'

describe('home blocks', () => {
  it('counts transfers at the highest fee plus bandwidth', () => {
    expect(fuelTransfers(42.5, { minFee: 2.8 })).toBe(13) // 42.5 / 3.145
    expect(fuelTransfers(3, { minFee: 2.8 })).toBe(0)
    expect(fuelTransfers(0, { minFee: 2.8 })).toBe(0)
  })

  it('offers rewards only from the server minimum', () => {
    expect(claimableReward(8.3, 5)).toBe(8.3)
    expect(claimableReward(5, 5)).toBe(5)
    expect(claimableReward(4.9, 5)).toBeUndefined()
    expect(claimableReward(8.3, undefined)).toBeUndefined()
    expect(claimableReward(undefined, 5)).toBeUndefined()
    expect(claimableReward(0, 0)).toBeUndefined()
  })
})
