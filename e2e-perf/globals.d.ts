export {}
declare global {
  interface Window {
    __perf: {
      start: () => void
      stop: () => unknown
      snapshot: () => unknown
      navArm: (predicate: string) => void
      navTap: () => void
      navResult: (windowMs?: number) => Promise<unknown>
    }
  }
}
