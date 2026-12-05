/**
 * Dev-preview helpers for vite.config.ts (spec 017). Everything here is dev-server
 * or build-check only; nothing is added to the app bundle.
 *
 * - devCacheDir: one optimised-deps cache per port, so two dev servers in one
 *   worktree never re-optimise each other's deps (the "Loading failed for the
 *   module …/.vite/deps/…" white screen).
 * - devTls: a trusted mkcert certificate when `.dev-certs/` exists (here or in the
 *   main worktree), else undefined (the caller falls back to basicSsl).
 * - devErrorOverlay: an inline classic script that shows WHY the page is blank
 *   (module load failure, runtime error, nothing rendered) with fixes.
 * - noMockInBuild: fails `vite build` if mock-API code or MSW reaches the bundle.
 */
import type { Plugin } from 'vite'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const MOCK_MODE = 'mock'
/** Default port of `npm run dev:mock`, away from the classic 5173. */
export const MOCK_DEFAULT_PORT = 5180

export function devCacheDir(root: string, port: number | undefined, mode: string): string | undefined {
  if (port)
    return path.join(root, 'node_modules', `.vite-${port}`)
  if (mode === MOCK_MODE)
    return path.join(root, 'node_modules', `.vite-${MOCK_DEFAULT_PORT}`)
  return undefined
}

/** Main worktree root when `root` is a linked git worktree (its `.git` is a file). */
function mainWorktreeRoot(root: string): string | undefined {
  try {
    const dotGit = readFileSync(path.join(root, '.git'), 'utf8')
    const match = /^gitdir: ?(\S.*)$/m.exec(dotGit)
    // <main>/.git/worktrees/<name>
    return match ? path.resolve(root, match[1].trim(), '..', '..', '..') : undefined
  }
  catch {
    return undefined
  }
}

export function devTls(root: string, env: { DEV_TLS_CERT?: string, DEV_TLS_KEY?: string }) {
  const candidates: Array<[string, string]> = []
  if (env.DEV_TLS_CERT && env.DEV_TLS_KEY)
    candidates.push([env.DEV_TLS_CERT, env.DEV_TLS_KEY])
  for (const dir of [root, mainWorktreeRoot(root)]) {
    if (dir)
      candidates.push([path.join(dir, '.dev-certs', 'cert.pem'), path.join(dir, '.dev-certs', 'key.pem')])
  }
  const found = candidates.find(([cert, key]) => existsSync(cert) && existsSync(key))
  return found ? { cert: readFileSync(found[0]), key: readFileSync(found[1]), certPath: found[0] } : undefined
}

/**
 * Plain script (no imports), injected before the app module: it still runs when
 * the module graph itself fails to load, which is exactly the blank-page case.
 */
const OVERLAY_SCRIPT = `(() => {
  var shown = false;
  var HINTS = {
    module: [
      'A dev module failed to load. Usually one of:',
      '1. An ad or tracker blocker (uBlock Origin, AdGuard, Firefox strict tracking protection) blocked a file whose URL contains "analytics" or "posthog". Allow localhost in the blocker, or click the shield in the Firefox address bar and turn protection off for this site.',
      '2. Two dev servers shared one deps cache and re-optimised it. Stop the server, run: npm run doctor -- --fix (removes idle caches), then start it with DEV_PORT=<port> (own cache node_modules/.vite-<port>).',
      '3. The server restarted after new deps were found: just reload.'
    ],
    runtime: ['The app threw during start-up. The stack is below and in the browser console.'],
    blank: ['Nothing rendered after 10 s and no error was caught.', 'Check the console, then run: npm run doctor']
  };
  var rootEl = function () { return document.getElementById('root'); };
  var appRendered = function () { var r = rootEl(); return !!(r && r.childElementCount); };
  function show(kind, detail) {
    // Only for a page that never rendered: a failed ad script on a working app is not our business.
    if (shown || window.__GASLESS_DEV_OVERLAY_OFF__ || (kind !== 'forced' && appRendered())) return;
    if (kind === 'forced') kind = 'runtime';
    shown = true;
    var host = document.createElement('div');
    host.id = 'gasless-dev-overlay';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    var root = host.attachShadow({ mode: 'open' });
    var esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); };
    root.innerHTML = '<style>div{font:14px/1.45 ui-monospace,Menlo,monospace;color:#f5f5f5;background:rgba(20,20,24,.97);position:absolute;inset:0;overflow:auto;padding:24px}h1{font:600 18px system-ui;color:#ff6b6b;margin:0 0 12px}li{margin:6px 0}pre{white-space:pre-wrap;background:#000;padding:12px;border-radius:8px;color:#ffb4b4}button{font:600 14px system-ui;padding:8px 14px;border-radius:8px;border:0;margin-right:8px;cursor:pointer}</style>'
      + '<div role="alert"><h1>Dev server: the app did not start (' + kind + ')</h1><ul>'
      + HINTS[kind].map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('')
      + '</ul><pre>' + esc(detail || '') + '</pre><button id="r">Reload</button><button id="c">Dismiss</button></div>';
    root.getElementById('r').onclick = function () { location.reload(); };
    root.getElementById('c').onclick = function () { host.remove(); };
    (document.body || document.documentElement).appendChild(host);
    // The app rendered after all (e.g. a reload of a lazy dep): remove the overlay by itself.
    var r = rootEl();
    if (r && window.MutationObserver) {
      var mo = new MutationObserver(function () { if (appRendered()) { host.remove(); mo.disconnect(); shown = false; } });
      mo.observe(r, { childList: true });
    }
  }
  window.__GASLESS_DEV_OVERLAY__ = show;
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      show('module', 'Failed to load ' + (t.src || t.href));
      return;
    }
    var msg = (e.error && e.error.stack) || e.message || '';
    if (/module|import|dynamically imported/i.test(msg)) show('module', msg);
    else if (!document.getElementById('root') || !document.getElementById('root').childElementCount) show('runtime', msg);
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason; var msg = (r && (r.stack || r.message)) || String(r);
    if (/Loading failed for the module|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(msg)) show('module', msg);
  });
  window.addEventListener('vite:preloadError', function (e) { show('module', String(e.payload && e.payload.message || e.payload)); });
  setTimeout(function () {
    var root = document.getElementById('root');
    if (root && !root.childElementCount) show('blank', 'location: ' + location.href);
  }, 10000);
})();`

export function devErrorOverlay(): Plugin {
  return {
    name: 'gasless:dev-error-overlay',
    apply: 'serve',
    transformIndexHtml() {
      return [{ tag: 'script', injectTo: 'head-prepend', children: OVERLAY_SCRIPT }]
    },
  }
}

/** Module ids that must never be in a production bundle. */
export const FORBIDDEN_IN_BUILD = [/\/src\/dev\/mock\//, /\/node_modules\/msw\//, /\/node_modules\/@mswjs\//, /\/node_modules\/@bundled-es-modules\//]

export function noMockInBuild(): Plugin {
  return {
    name: 'gasless:no-mock-in-build',
    apply: 'build',
    generateBundle(_options, bundle) {
      const leaks: string[] = []
      for (const [fileName, item] of Object.entries(bundle)) {
        if (/mockServiceWorker/i.test(fileName))
          leaks.push(fileName)
        if (item.type !== 'chunk')
          continue
        for (const id of Object.keys(item.modules)) {
          if (FORBIDDEN_IN_BUILD.some(re => re.test(id.replace(/\\/g, '/'))))
            leaks.push(`${fileName} <- ${id}`)
        }
      }
      if (leaks.length)
        this.error(`Mock API code reached the production bundle (spec 017):\n  ${leaks.join('\n  ')}`)
    },
    // Files copied from public/ are not bundle entries: scan the output folder too.
    writeBundle(options) {
      const dir = options.dir
      if (!dir || !existsSync(dir))
        return
      const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true })
        .flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
      const workers = walk(dir).filter(f => /mockServiceWorker/i.test(path.basename(f)))
      if (workers.length)
        this.error(`MSW worker file in the build output (remove it from public/): ${workers.join(', ')}`)
    },
  }
}

/**
 * Mock mode: MSW answers /api inside the page. If it did not start, answer here with
 * a clear 503 instead of the SPA fallback (index.html with 200), and never proxy.
 */
export function mockApiFallback(isMock: boolean, apiBaseUrl?: string): Plugin {
  return {
    name: 'gasless:mock-api-fallback',
    apply: 'serve',
    configResolved() {
      // A shell variable or .env.mock.local beats .env.mock: refuse a real API base URL.
      if (isMock && apiBaseUrl)
        throw new Error(`Mock mode needs an empty VITE_API_BASE_URL, got "${apiBaseUrl}" (shell or .env.mock.local). See openspec/specs/dev-experience/spec.md.`)
    },
    configureServer(server) {
      if (!isMock)
        return
      server.middlewares.use('/api', (_req, res) => {
        res.statusCode = 503
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ statusCode: 503, code: 'MOCK_NOT_RUNNING', message: 'Mock mode: the in-page mock API did not intercept this request. See the browser console.' }))
      })
    },
  }
}
