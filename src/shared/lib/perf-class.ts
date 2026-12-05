/**
 * Device performance class: one honest probe that writes `html[data-perf]`
 * ("low" | "average" | "high"), the switch the CSS already reads to drop the
 * expensive parts of the glass system (glass.css: `--glass-blur`, solid
 * fallbacks, ambient gradients removed) and the decorative loops (more-life.css,
 * social.css, walt.css).
 *
 * Before this module, `html[data-perf]` was only ever written by the inline
 * script in index.html, and only for a Telegram Android user agent
 * (`...; LOW)`), so every iOS and desktop client — and every Android WebView that
 * does not print the class — kept `backdrop-filter: blur(32px)` on the tab bar
 * and the infinite loops running, forever. Nothing in src/ read or wrote it.
 *
 * Cheap by construction:
 * - the static hints (cores, memory, Android UA) are read once, synchronously;
 * - the frame sample is 60 rAF deltas (~1 s) that starts only after the first
 *   paint plus a 300 ms settle, so the unlock/entrance animations never count
 *   against the device;
 * - the attribute is written at most twice (once from the hints, once from the
 *   measurement) and only ever downward: a device that measured "low" is never
 *   promoted back by a lucky later frame.
 *
 * Wire it once, after the first paint (`main.tsx`): `startPerfClassProbe()`.
 * `applyPerfClassProbe()` is the synchronous part, for the rare caller that
 * needs the class before any frame is drawn.
 */

export type PerfClass = 'low' | 'average' | 'high'

let current: PerfClass | null = null
/** True once the frame sample decided the class: a measured verdict is final. */
let judged = false
/** The probe runs once per page load. */
let started = false

/** The class decided so far, or null before the probe ran. */
export function perfClass(): PerfClass | null {
  if (current)
    return current
  const el = typeof document === 'undefined' ? null : document.documentElement
  const attr = el?.dataset.perf
  return attr === 'low' || attr === 'average' || attr === 'high' ? attr : null
}

/** True on a device class where blur and endless loops are off (glass.css). */
export function isLowPerf(): boolean {
  return perfClass() === 'low'
}

/**
 * Writes the class to `html[data-perf]`.
 *
 * - `measure`: the probe's verdict. It overrides any hint, and it is final.
 * - `hint`: a guess from the static hints, only used when it is `low` (a device
 *   the UA already calls weak gets the cheaper glass at once) and never as a
 *   ceiling: a fast phone whose 4 cores hint "average" is promoted by the
 *   measurement, which is the whole point of measuring.
 *
 * "low" is terminal either way: a device measured (or declared) weak is not
 * promoted back by one lucky frame.
 */
export function setPerfClass(next: PerfClass, from: 'hint' | 'measure' = 'measure'): PerfClass {
  if (judged && from === 'hint')
    return current ?? next
  const floor = current === 'low' || (current === null && typeof document !== 'undefined' && document.documentElement.dataset.perf === 'low')
  const decided: PerfClass = floor ? 'low' : next
  if (from === 'measure')
    judged = true
  current = decided
  if (typeof document !== 'undefined')
    document.documentElement.dataset.perf = decided
  return decided
}

interface NavigatorHints {
  hardwareConcurrency?: number
  deviceMemory?: number
  userAgent?: string
}

/** The static hints, no measurement: cores, memory, an Android WebView. */
function hintedClass(): PerfClass | null {
  if (typeof navigator === 'undefined')
    return null
  const nav = navigator as Navigator & NavigatorHints
  const cores = nav.hardwareConcurrency ?? 0
  const memory = nav.deviceMemory ?? 0
  const android = /Android/i.test(nav.userAgent ?? '')
  // Low: a phone the mobile web considers weak anyway (2 GB, 4 cores, mid Android).
  if (memory > 0 && memory <= 2)
    return 'low'
  if (memory > 0 && memory <= 3 && android)
    return 'low'
  if (cores > 0 && cores <= 4 && android)
    return 'low'
  if (cores > 0 && cores <= 4)
    return 'average'
  if (memory > 0 && memory <= 4)
    return 'average'
  return null
}

function median(samples: number[]): number {
  const s = [...samples].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/**
 * A fixed JS workload, timed. Frame deltas alone cannot see a weak device: rAF is
 * vsync-bound, so an idle page reads 16.7 ms even at a 6x CPU throttle (measured:
 * a Mac stays at "high" down to 6x). This loop is 1.5 ms on a desktop Chromium,
 * 6.2 ms at 4x, 9.5 ms at 6x, 16.5 ms at 10x, so the thresholds below are "N times
 * slower than a desktop browser", which is what a phone is.
 */
function workloadMs(): number {
  const N = 200_000
  const arr = new Float64Array(64)
  const t0 = performance.now()
  let s = 0
  for (let i = 0; i < N; i++) {
    s += Math.sqrt(i) * Math.sin(i * 0.0001)
    arr[i & 63] = s
  }
  return performance.now() - t0
}

/** The worse of the two: a measured 14 ms workload, or a device that cannot hold frames. */
function measuredClass(): PerfClass | null {
  // Twice, keep the faster: the first pass pays the JIT warm-up.
  const work = Math.min(workloadMs(), workloadMs())
  if (work > 30)
    return 'low'
  if (work > 14)
    return 'average'
  return null
}

/**
 * The synchronous half: the hints only. Called before the first frame when a
 * caller needs `data-perf` (the CSS falls back to the full glass otherwise).
 */
export function applyPerfClassProbe(): PerfClass | null {
  // Only a "low" hint is worth acting on before the measurement: it spares a weak
  // device the expensive first paint. Anything better waits for the probe, so a
  // fast phone is never painted with the cheaper glass and then upgraded (the old
  // code committed "average" here, and its floor then made it permanent: a phone
  // reporting 4 cores kept the 16 px blur for the whole session).
  if (hintedClass() === 'low')
    return setPerfClass('low', 'hint')
  return perfClass()
}

/**
 * Samples ~60 frames and records the class. Skipped entirely when the index.html
 * UA probe already said "low" (nothing to improve on) and when the page is
 * hidden (a background tab's rAF is throttled to 1 Hz and would read as "low").
 */
export function startPerfClassProbe(): void {
  if (started || typeof window === 'undefined')
    return
  started = true
  applyPerfClassProbe()
  if (perfClass() === 'low')
    return
  const judge = (deltas: number[]) => {
    // The workload decides; a device that also cannot hold frames (median > 24 ms)
    // is "low" whatever the workload says.
    const work = measuredClass()
    if (deltas.length < 20) {
      setPerfClass(work ?? 'average', 'measure')
      return
    }
    // The MEDIAN frame, not a percentile: a fast phone with one dropped frame in
    // the sample still reads 16.7, while a 4-core WebView that cannot hold 60 fps
    // reads its real 22-33 ms. The 3 worst are dropped so a GC pause cannot decide
    // for the session.
    const frame = median([...deltas].sort((a, b) => a - b).slice(0, -3))
    setPerfClass(frame > 24 ? 'low' : (work ?? 'high'), 'measure')
  }
  const sample = () => {
    if (document.visibilityState !== 'visible')
      return
    const deltas: number[] = []
    let last = 0
    const tick = (now: number) => {
      if (last)
        deltas.push(now - last)
      last = now
      if (deltas.length < 60)
        requestAnimationFrame(tick)
      else
        judge(deltas)
    }
    requestAnimationFrame(tick)
  }
  // After the first paint and a short settle: entrance animations are not the device.
  setTimeout(sample, 600)
}
