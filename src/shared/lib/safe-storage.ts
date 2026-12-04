/**
 * localStorage / sessionStorage that never throws: storage can be disabled
 * (private mode, some webviews: SecurityError), full (QuotaExceededError) or
 * hold a corrupt value. Nothing here may break a screen or startup.
 */
type WebStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function resolve(kind: 'local' | 'session'): WebStorage | null {
  try {
    return kind === 'local' ? globalThis.localStorage : globalThis.sessionStorage
  }
  catch {
    return null
  }
}

export function storageGet(kind: 'local' | 'session', key: string, storage = resolve(kind)): string | null {
  try {
    return storage?.getItem(key) ?? null
  }
  catch {
    return null
  }
}

/** Writes a string. `undefined`/`null` is never written as "undefined": the key is removed instead. False when nothing was stored. */
export function storageSet(kind: 'local' | 'session', key: string, value: string | null | undefined, storage = resolve(kind)): boolean {
  try {
    if (value === undefined || value === null) {
      storage?.removeItem(key)
      return false
    }
    storage?.setItem(key, value)
    return !!storage
  }
  catch {
    return false
  }
}

/** Parsed JSON, or `fallback` when the key is missing, unreadable or corrupt. */
export function storageGetJson<T>(kind: 'local' | 'session', key: string, fallback: T, storage = resolve(kind)): T {
  const raw = storageGet(kind, key, storage)
  if (!raw || raw === 'undefined')
    return fallback
  try {
    const value = JSON.parse(raw) as T | null
    return value ?? fallback
  }
  catch {
    return fallback
  }
}

export function storageSetJson(kind: 'local' | 'session', key: string, value: unknown, storage = resolve(kind)): boolean {
  if (value === undefined)
    return false
  let json: string
  try {
    json = JSON.stringify(value)
  }
  catch {
    return false
  }
  return storageSet(kind, key, json, storage)
}
