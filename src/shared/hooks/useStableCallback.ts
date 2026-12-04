import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * A callback with a stable identity that always calls the latest `fn` (perf): lets a
 * memoised child (keypad, chips) skip re-rendering when only the handler's closure changed.
 * Call it from events only, not during render.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn)
  useLayoutEffect(() => {
    ref.current = fn
  })
  return useCallback((...args: A) => ref.current(...args), [])
}
