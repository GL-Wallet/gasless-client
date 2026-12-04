import { describe, expect, it } from 'vitest'
import { storageGet, storageGetJson, storageSet, storageSetJson } from '../safe-storage'

function memory(opts: { throwOnSet?: boolean, throwOnGet?: boolean } = {}) {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (k: string) => {
      if (opts.throwOnGet)
        throw new DOMException('denied', 'SecurityError')
      return map.get(k) ?? null
    },
    setItem: (k: string, v: string) => {
      if (opts.throwOnSet)
        throw new DOMException('full', 'QuotaExceededError')
      map.set(k, String(v))
    },
    removeItem: (k: string) => void map.delete(k),
  }
}

describe('safe storage', () => {
  it('never stores "undefined"', () => {
    const s = memory()
    s.map.set('k', 'old')
    expect(storageSet('local', 'k', undefined, s)).toBe(false)
    expect(s.map.has('k')).toBe(false)
    expect(storageSetJson('local', 'j', undefined, s)).toBe(false)
    expect(s.map.has('j')).toBe(false)
  })
  it('survives quota and security errors', () => {
    expect(storageSet('local', 'k', 'v', memory({ throwOnSet: true }))).toBe(false)
    expect(storageGet('local', 'k', memory({ throwOnGet: true }))).toBeNull()
  })
  it('reads corrupt JSON as the fallback', () => {
    const s = memory()
    s.map.set('bad', '{oops')
    s.map.set('u', 'undefined')
    expect(storageGetJson('local', 'bad', { a: 1 }, s)).toEqual({ a: 1 })
    expect(storageGetJson('local', 'u', [], s)).toEqual([])
    expect(storageGetJson('local', 'missing', 0, s)).toBe(0)
    storageSetJson('local', 'ok', { b: 2 }, s)
    expect(storageGetJson('local', 'ok', null, s)).toEqual({ b: 2 })
  })
  it('a cyclic value is refused, not thrown', () => {
    const a: Record<string, unknown> = {}
    a.a = a
    expect(storageSetJson('local', 'c', a, memory())).toBe(false)
  })
})
