/**
 * Minimal describe/it/expect with the vitest call shape, so these tests run
 * before vitest lands (`node scripts`-free: esbuild bundle + node, see spec 013).
 * When vitest is in the repo, replace the import with `from 'vitest'` and
 * rename the files to *.test.ts.
 */
let failures = 0
let passes = 0
const prefix: string[] = []

export function describe(name: string, fn: () => void) {
  prefix.push(name)
  fn()
  prefix.pop()
}

export function it(name: string, fn: () => void) {
  const title = [...prefix, name].join(' > ')
  try {
    fn()
    passes++
  }
  catch (error) {
    failures++
    console.error(`FAIL ${title}\n  ${(error as Error).message}`)
  }
}

function fmt(v: unknown) {
  return JSON.stringify(v)
}

export function expect<T>(actual: T) {
  return {
    toBe(expected: T) {
      if (!Object.is(actual, expected))
        throw new Error(`expected ${fmt(actual)} to be ${fmt(expected)}`)
    },
    toEqual(expected: unknown) {
      if (fmt(actual) !== fmt(expected))
        throw new Error(`expected ${fmt(actual)} to equal ${fmt(expected)}`)
    },
    toBeNull() {
      if (actual !== null)
        throw new Error(`expected ${fmt(actual)} to be null`)
    },
  }
}

export function report() {
  // eslint-disable-next-line no-console -- test runner output
  console.log(`${passes} passed, ${failures} failed`)
  if (failures)
    throw new Error(`${failures} test(s) failed`)
}
