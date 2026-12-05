/*
 * Perf instrumentation injected before the app loads (page.addInitScript).
 * Plain browser JS, no imports. Exposes window.__perf:
 *   start() / stop()  -> frame deltas (rAF), long tasks, long animation frames (LoAF),
 *                        React commits between the two
 *   snapshot()        -> live animations, on-screen backdrop-filter layers, nodes, heap
 * React commits are counted through a minimal DevTools global hook (works in production
 * builds): commits, and components that actually rendered (PerformedWork flag on fibers
 * that are new objects since the last commit; untouched subtrees are skipped).
 */
(() => {
  if (window.__perf)
    return
  const state = { recording: false, frames: [], longtasks: [], loafs: [], commits: 0, rendered: 0, names: new Map(), last: 0, raf: 0 }
  // Fiber -> commit generation it was last walked in. A fiber object is fresh in this
  // commit (rendered or cloned) when it was never seen or is older than its alternate;
  // otherwise it is the untouched current fiber of a skipped subtree.
  const gen = new WeakMap()
  let commitNo = 0
  const COMPONENT_TAGS = new Set([0, 1, 11, 14, 15])

  function fresh(fiber) {
    const g = gen.get(fiber)
    if (g === undefined)
      return true
    const a = fiber.alternate && gen.get(fiber.alternate)
    return a !== undefined && a !== null && g < a
  }

  function walk(root) {
    commitNo++
    let rendered = 0
    const stack = [root]
    while (stack.length) {
      const fiber = stack.pop()
      if (!fiber)
        continue
      if (fiber.sibling)
        stack.push(fiber.sibling)
      if (!fresh(fiber))
        continue
      gen.set(fiber, commitNo)
      if (COMPONENT_TAGS.has(fiber.tag) && (fiber.flags & 1)) {
        rendered++
        if (state.recording) {
          const t = fiber.type && (fiber.type.displayName || fiber.type.name || (fiber.type.render && (fiber.type.render.displayName || fiber.type.render.name)) || (fiber.type.type && (fiber.type.type.displayName || fiber.type.type.name)))
          const n = t || '?'
          state.names.set(n, (state.names.get(n) || 0) + 1)
        }
      }
      if (fiber.child)
        stack.push(fiber.child)
    }
    return rendered
  }

  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(),
    supportsFiber: true,
    isDisabled: false,
    inject(renderer) {
      const id = this.renderers.size + 1
      this.renderers.set(id, renderer)
      return id
    },
    checkDCE() {},
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(_id, root) {
      const r = walk(root.current)
      if (state.recording) {
        state.commits++
        state.rendered += r
      }
    },
  }

  state.longtaskSupported = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.includes('longtask'))
  if (state.longtaskSupported) {
    new PerformanceObserver((list) => {
      if (!state.recording)
        return
      for (const e of list.getEntries())
        state.longtasks.push(Math.round(e.duration))
    }).observe({ type: 'longtask', buffered: false })
  }

  // Long Animation Frames (Chrome 123+): a frame over 50 ms with the script that caused
  // it. Long Tasks stop at the task boundary; LoAF also counts rendering work and
  // attributes it, which is what a janked frame actually is. Unsupported engines get
  // null (the harness prints "n/a" rather than a fake 0).
  state.loafSupported = !!(window.PerformanceObserver && PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'))
  if (state.loafSupported) {
    new PerformanceObserver((list) => {
      if (!state.recording)
        return
      for (const e of list.getEntries()) {
        const scripts = (e.scripts || []).map(s => ({
          source: String(s.sourceURL || '').split('/').pop() || '(inline)',
          fn: s.sourceFunctionName || '(anonymous)',
          /** Style+layout this script forced synchronously: the layout-thrash signal. */
          forced: Math.round(s.forcedStyleAndLayoutDuration || 0),
          duration: Math.round(s.duration),
        })).sort((a, b) => b.duration - a.duration).slice(0, 3)
        state.loafs.push({
          duration: Math.round(e.duration),
          blocking: Math.round(e.blockingDuration || 0),
          renderStart: e.renderStart ? Math.round(e.renderStart - e.startTime) : null,
          styleLayout: e.styleAndLayoutStart ? Math.round(e.styleAndLayoutStart - e.startTime) : null,
          scripts,
        })
      }
    }).observe({ type: 'long-animation-frame', buffered: false })
  }

  function loop(now) {
    if (!state.recording)
      return
    if (state.last)
      state.frames.push(now - state.last)
    state.last = now
    state.raf = requestAnimationFrame(loop)
  }

  function visible(el) {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth
  }

  // --- Navigation latency: tap -> first frame of the response -> transition end. ---
  const vt = { started: 0, ready: 0, finished: 0 }
  const origVT = document.startViewTransition && document.startViewTransition.bind(document)
  if (origVT) {
    document.startViewTransition = function (cb) {
      const t = origVT(cb)
      vt.started = performance.now()
      const ready = () => {
        vt.ready = performance.now()
      }
      const finished = () => {
        vt.finished = performance.now()
      }
      t.ready.then(ready, ready)
      t.finished.then(finished, finished)
      return t
    }
  }
  const nav = { armed: false, tap: 0, response: 0, lastBusy: 0, frames: [], last: 0, predicate: null, lastStyleMutation: 0 }
  new MutationObserver((list) => {
    if (!nav.armed)
      return
    for (const m of list) {
      if (m.type === 'attributes' && m.attributeName === 'style') {
        nav.lastStyleMutation = performance.now()
        break
      }
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] })
  addEventListener('click', (e) => {
    if (nav.armed && !nav.tap)
      nav.tap = e.timeStamp
  }, true)
  function finiteRunning() {
    for (const a of document.getAnimations()) {
      if (a.playState !== 'running')
        continue
      const timing = a.effect && a.effect.getComputedTiming && a.effect.getComputedTiming()
      if (timing && timing.iterations !== Infinity)
        return true
    }
    return false
  }
  function navLoop() {
    if (!nav.armed)
      return
    // The callback's own time, not the frame's begin time: a long task delays it.
    const now = performance.now()
    if (nav.tap) {
      if (nav.last)
        nav.frames.push(now - nav.last)
      nav.last = now
      if (!nav.response) {
        let ok = false
        try {
          ok = nav.predicate()
        }
        catch {}
        const vtActive = vt.started >= nav.tap
        if (ok && (!vtActive || vt.ready))
          nav.response = vtActive ? vt.ready : now
      }
      if (finiteRunning())
        nav.lastBusy = now
    }
    requestAnimationFrame(navLoop)
  }

  window.__perf = {
    navArm(predicateSource) {
      Object.assign(nav, { armed: true, tap: 0, response: 0, lastBusy: 0, frames: [], last: 0, lastStyleMutation: 0, // eslint-disable-next-line no-new-func -- the harness passes the page predicate as source
        predicate: new Function(`return (${predicateSource})`) })
      vt.started = vt.ready = vt.finished = 0
      requestAnimationFrame(navLoop)
    },
    /** For taps that are not a click (Telegram BackButton): mark the tap now. */
    navTap() {
      nav.tap = performance.now()
    },
    async navResult(windowMs = 1500) {
      const frame = () => new Promise(r => requestAnimationFrame(r))
      while (performance.now() - (nav.tap || performance.now()) < windowMs) {
        await frame()
        const busy = Math.max(nav.lastBusy, nav.lastStyleMutation, vt.started >= nav.tap ? vt.finished : 0)
        if (nav.tap && nav.response && performance.now() - Math.max(busy, nav.response) > 300)
          break
      }
      nav.armed = false
      const vtUsed = vt.started >= nav.tap && nav.tap > 0
      const end = Math.max(nav.response, nav.lastBusy, nav.lastStyleMutation, vtUsed ? vt.finished : 0)
      const inWindow = nav.frames
      return {
        response: nav.response ? Math.round(nav.response - nav.tap) : null,
        end: nav.response ? Math.round(end - nav.tap) : null,
        viewTransition: vtUsed,
        vtCapture: vtUsed && vt.ready ? Math.round(vt.ready - vt.started) : null,
        dropped: inWindow.filter(f => f > 20).length,
        maxFrame: inWindow.length ? Math.round(Math.max(...inWindow)) : null,
      }
    },

    start() {
      Object.assign(state, { recording: true, frames: [], longtasks: [], loafs: [], commits: 0, rendered: 0, names: new Map(), last: 0 })
      state.raf = requestAnimationFrame(loop)
    },
    stop() {
      state.recording = false
      cancelAnimationFrame(state.raf)
      const top = [...state.names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
      const loafs = state.loafs
      return {
        frames: state.frames,
        longtasks: state.longtaskSupported ? state.longtasks : null,
        commits: state.commits,
        rendered: state.rendered,
        topRendered: top,
        // null (not 0) when the engine has no LoAF: "not measured" must not read as "fine".
        loafSupported: state.loafSupported,
        loaf: state.loafSupported ? loafs : null,
        loafCount: state.loafSupported ? loafs.length : null,
        /** Sum of blockingDuration: the part of the jank that delayed input. */
        loafBlockingMs: state.loafSupported ? loafs.reduce((a, e) => a + e.blocking, 0) : null,
        loafWorstMs: state.loafSupported && loafs.length ? Math.max(...loafs.map(e => e.duration)) : (state.loafSupported ? 0 : null),
        loafForcedLayoutMs: state.loafSupported ? loafs.reduce((a, e) => a + e.scripts.reduce((x, s) => x + s.forced, 0), 0) : null,
      }
    },
    snapshot() {
      const all = document.querySelectorAll('*')
      let blur = 0
      let blurVisible = 0
      let filters = 0
      const blurList = []
      for (const el of all) {
        const s = getComputedStyle(el)
        const bf = s.backdropFilter || s.webkitBackdropFilter
        if (bf && bf !== 'none') {
          blur++
          if (visible(el)) {
            blurVisible++
            blurList.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`)
          }
        }
        if (s.filter && s.filter !== 'none' && visible(el))
          filters++
      }
      const anims = document.getAnimations().filter(a => a.playState === 'running')
      const animVisible = anims.filter(a => a.effect && a.effect.target && a.effect.target.isConnected && visible(a.effect.target)).length
      const heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null
      return { nodes: all.length, blurLayers: blur, blurVisible, blurList, filtersVisible: filters, animations: anims.length, animationsVisible: animVisible, heapMB: heap, imgs: document.images.length }
    },
  }
})()
