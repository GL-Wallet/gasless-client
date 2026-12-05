import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * `perf-class` decides which of the glass blur / endless loops a device gets.
 * The bug this locks: a static hint (4 cores -> "average") used to be a ceiling,
 * because `setPerfClass` refused to raise a class it had already written — so a
 * fast phone kept the cheaper 16 px blur for the whole session and the measurement
 * could never correct it.
 */
describe('perf class', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('a measurement is not capped by an earlier hint', async () => {
    const { perfClass, setPerfClass } = await import('@/shared/lib/perf-class')
    setPerfClass('average', 'hint')
    expect(perfClass()).toBe('average')
    setPerfClass('high', 'measure')
    expect(perfClass()).toBe('high')
  })

  it('a measured "low" is final, whichever hint comes later', async () => {
    const { perfClass, setPerfClass } = await import('@/shared/lib/perf-class')
    setPerfClass('low', 'measure')
    setPerfClass('high', 'hint')
    expect(perfClass()).toBe('low')
    setPerfClass('high', 'measure')
    expect(perfClass()).toBe('low')
  })

  it('a better hint never overrides a measured verdict', async () => {
    const { perfClass, setPerfClass } = await import('@/shared/lib/perf-class')
    setPerfClass('average', 'measure')
    setPerfClass('low', 'hint')
    expect(perfClass()).toBe('average')
  })
})
