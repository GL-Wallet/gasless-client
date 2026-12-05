/* eslint-disable node/prefer-global/process */
import type { Plugin } from 'vite'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { vitePluginCacheBuster } from '@piplup/vite-plugin-cache-buster'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react-swc'

import { obfuscator } from 'rollup-obfuscator'
import { defineConfig, loadEnv } from 'vite'
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer'
import tsconfigPaths from 'vite-tsconfig-paths'
import { devAccessGuard, devApiGuard, devInitData, isTruthy } from './vite/dev-init-data'
import { devCacheDir, devErrorOverlay, devTls, MOCK_DEFAULT_PORT, MOCK_MODE, mockApiFallback, noMockInBuild } from './vite/dev-preview'

type ModuleInfoGetter = (id: string) => { isEntry: boolean, importers: readonly string[] } | null
const reachable = new Map<string, boolean>()

/** True when `id` is imported from an entry through static imports only. */
function isStaticallyReachable(id: string, getModuleInfo: ModuleInfoGetter): boolean {
  const cached = reachable.get(id)
  if (cached !== undefined)
    return cached
  const seen = new Set<string>()
  const visit = (current: string): boolean => {
    if (reachable.get(current) === true)
      return true
    if (seen.has(current))
      return false
    seen.add(current)
    const info = getModuleInfo(current)
    if (!info)
      return false
    if (info.isEntry || info.importers.some(visit)) {
      reachable.set(current, true)
      return true
    }
    return false
  }
  const result = visit(id)
  // A full walk that found no path is final; partial walks inside cycles are not cached.
  reachable.set(id, result)
  return result
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  process.env = { ...process.env, ...loadEnv(mode, process.cwd()) }
  // A `NODE_ENV=production` exported by the shell (CI images, agent sandboxes) makes Vite
  // resolve React's production runtime while esbuild still emits `jsxDEV` calls, so every
  // page throws `_jsxDEV is not a function` and renders white. `serve` is always development.
  if (command === 'serve')
    process.env.NODE_ENV = 'development'
  // Non-VITE_ variables (DEV_*) stay on the dev server and never reach the bundle.
  const devEnv = loadEnv(mode, process.cwd(), 'DEV_')
  // Set DEV_TUNNEL=1 when the dev server is opened through cloudflared/ngrok (HTTPS on 443).
  const isTunnel = isTruthy(devEnv.DEV_TUNNEL)
  // Browser/tunnel modes listen on localhost only (cloudflared connects locally).
  // Classic `npm run dev` keeps LAN access for phones on the same network.
  const isBrowserMode = mode === 'browser'
  // `npm run dev:tg:local`: real Telegram on this computer opens https://127.0.0.1 with a
  // locally trusted (mkcert) certificate instead of a tunnel.
  const isLocalTg = isTruthy(process.env.DEV_LOCAL_TG)
  const localTls = isLocalTg && process.env.DEV_TLS_CERT && process.env.DEV_TLS_KEY
    ? { cert: readFileSync(process.env.DEV_TLS_CERT), key: readFileSync(process.env.DEV_TLS_KEY) }
    : undefined
  // `npm run dev:mock` (spec 017): in-page mock API, no backend, no Telegram, no bot token.
  // Plain HTTP on localhost (no certificate warning); DEV_HTTPS=1 opts into TLS.
  const isMock = mode === MOCK_MODE
  const port = Number(devEnv.DEV_PORT) || (isMock ? MOCK_DEFAULT_PORT : 5173)
  // A trusted mkcert certificate (.dev-certs/) when present, else basicSsl's self-signed one.
  const tls = localTls ?? (isMock && !isTruthy(devEnv.DEV_HTTPS) ? undefined : devTls(process.cwd(), devEnv))
  const useBasicSsl = !tls && !(isMock && !isTruthy(devEnv.DEV_HTTPS))
  // `PERF_BUILD=1 vite build --mode mock` (scripts/perf): a production-optimised bundle
  // (minified, obfuscated, React production) that still carries the mock API and the
  // dev Telegram env, so the perf harness can measure what users run. Never deployed:
  // it goes to dist-perf/ and is the only build allowed to contain the mock.
  const isPerfBuild = isMock && isTruthy(process.env.PERF_BUILD)

  return {
    // Mock mode is hermetic (spec 017): `.env.local` may point the dev build at a local
    // TRE node + TronGrid shim for full-stack work, and Vite loads that file in every
    // mode. The mock answers the app's own chain hosts and refuses every other origin
    // (that is how "never reaches a network" is enforced), so a local chain would read
    // as balance 0 / empty history. The fixed dev mnemonic is worse: every "Create new
    // wallet" would derive the same address as the seeded one (duplicate wallets).
    // Pin both to empty in mock (and the perf mock build) so the app uses its defaults.
    ...(isMock
      ? {
          define: {
            ...(isPerfBuild ? { 'import.meta.env.DEV': 'true' } : {}),
            'import.meta.env.VITE_TRON_NODE': '""',
            'import.meta.env.VITE_USDT_CONTRACT_ADDRESS': '""',
            'import.meta.env.VITE_TRONGRID_BASE_URL': '""',
            'import.meta.env.VITE_DEV_MNEMONIC': '""',
          },
        }
      : isPerfBuild ? { define: { 'import.meta.env.DEV': 'true' } } : {}),
    // One deps cache per port: parallel servers never re-optimise each other's deps.
    cacheDir: devCacheDir(process.cwd(), Number(devEnv.DEV_PORT) || undefined, mode),
    optimizeDeps: isMock ? { include: ['msw', '@mswjs/interceptors', '@mswjs/interceptors/fetch', '@mswjs/interceptors/XMLHttpRequest'] } : undefined,
    build: {
      // Maps exist only for the Sentry upload (CI with a token), are not referenced from
      // the bundles, and the plugin deletes them after upload; Caddy answers 404 for *.map.
      sourcemap: process.env.SENTRY_AUTH_TOKEN && process.env.CI ? 'hidden' : false,
      outDir: isPerfBuild ? 'dist-perf' : 'dist',
      // Vite's modulepreload polyfill is ~1.3 KB inlined in the entry chunk and,
      // worse, a MutationObserver on the whole document for the life of the app.
      // Both <link rel=modulepreload> hints here are the entry's own static
      // imports, which the browser fetches anyway; a browser without support
      // (iOS < 17.2) just ignores the hint.
      modulePreload: { polyfill: false },
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
        },
        output: {
          manualChunks: (id, { getModuleInfo }) => {
            // posthog-js is imported dynamically only when VITE_POSTHOG_KEY is set: keep it out of vendor.
            // Chunk names avoid "analytics"/"tracking": blockers drop files by name. Both load
            // with import() and the app runs without them.
            if (/node_modules\/(?:posthog-js|@posthog)\//.test(id)) {
              return 'ph'
            }
            if (/node_modules\/@telegram-apps\/analytics\//.test(id)) {
              return 'tga'
            }
            // TronWeb is the wallet engine: 862 KB minified (223 KB gzipped) with
            // its crypto stack, and only reachable through src/kernel/tron/lazy.ts.
            // Its own chunk keeps it out of vendor (which index.html preloads) and
            // lets it stay cached across deploys. The packages below are used by
            // nothing but TronWeb (checked with bundle-graph.txt), so they travel
            // with it: ethers, @noble/* + aes-js (ethereum-cryptography), bignumber,
            // semver. `validator`/`google-protobuf` stay in vendor: @tma.js needs them
            // at startup for initData.
            if (/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:tronweb|ethers|ethereum-cryptography|@noble\/|aes-js|bignumber\.js|semver)\//.test(id)) {
              return 'tron'
            }
            // Only packages the app needs at startup go to vendor. Wallet
            // adapters / WalletConnect (spec 007) are dynamically imported and
            // must stay in their own lazy chunks.
            if (id.includes('node_modules') && isStaticallyReachable(id, getModuleInfo)) {
              return 'vendor'
            }
          },
        },
      },
    },

    plugins: [
      // Allows using React dev server along with building a React application with Vite.
      // https://npmjs.com/package/@vitejs/plugin-react-swc
      react(),
      // Allows using the compilerOptions.paths property in tsconfig.json.
      // https://www.npmjs.com/package/vite-tsconfig-paths
      tsconfigPaths(),
      // Allows using self-signed certificates to run the dev server using HTTPS.
      // https://www.npmjs.com/package/@vitejs/plugin-basic-ssl
      ...(useBasicSsl ? [basicSsl()] : []),
      devErrorOverlay(),
      mockApiFallback(isMock, process.env.VITE_API_BASE_URL),
      // The first screen's data comes from VITE_API_BASE_URL over a cold
      // connection: open DNS + TCP + TLS while the bundle is still downloading,
      // instead of after it (one RTT + one handshake off the first request).
      // Empty/relative in mock and browser modes, where nothing is injected.
      {
        name: 'gasless:preconnect-api',
        transformIndexHtml(html) {
          const raw = String(process.env.VITE_API_BASE_URL ?? '').trim()
          if (!/^https?:\/\//i.test(raw))
            return html
          const { origin } = new URL(raw)
          if (!origin || origin === 'null')
            return html
          return html.replace(
            '</title>',
            `</title>\n    <link rel="preconnect" href="${origin}" crossorigin />\n    <link rel="dns-prefetch" href="${origin}" />`,
          )
        },
      },
      ...(isPerfBuild ? [] : [noMockInBuild()]),
      // Perf build: module sizes per chunk for scripts/perf (bundle offenders).
      ...(isPerfBuild
        ? [{
          name: 'gasless:perf-bundle-stats',
          generateBundle(_options, bundle) {
            const chunks: Record<string, Record<string, number>> = {}
            for (const [file, item] of Object.entries(bundle)) {
              if (item.type === 'chunk')
                chunks[file] = Object.fromEntries(Object.entries(item.modules).map(([id, m]) => [id.replace(process.cwd(), ''), m.renderedLength]))
            }
            this.emitFile({ type: 'asset', fileName: 'bundle-stats.json', source: JSON.stringify(chunks) })
            // Who pulled a heavy package into a chunk: one line per module of the
            // packages below, with the chunks of its direct importers.
            const tracked = /node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:tronweb|ethers|validator|@noble|google-protobuf|bignumber\.js|semver|aes-js|@sentry-internal\/replay|motion-dom)\//
            const graph: string[] = []
            for (const [file, item] of Object.entries(bundle)) {
              if (item.type !== 'chunk')
                continue
              for (const id of Object.keys(item.modules)) {
                if (!tracked.test(id))
                  continue
                const importers = (this.getModuleInfo(id)?.importers ?? [])
                  // ES2020 target: `Object.hasOwn` is ES2022, and spreading a Set needs
                  // downlevelIteration. The older forms keep this file compiling as-is.
                  .map(importer => Object.entries(bundle).find(([, c]) => c.type === 'chunk' && Object.prototype.hasOwnProperty.call(c.modules, importer))?.[0] ?? importer)
                graph.push(`${file} <- ${id.replace(process.cwd(), '')} <- ${Array.from(new Set(importers)).join(', ')}`)
              }
            }
            this.emitFile({ type: 'asset', fileName: 'bundle-graph.txt', source: graph.join('\n') })
          },
        } satisfies Plugin]
        : []),

      // Dev only: signed initData for running outside Telegram. See docs/guides/dev-local.md.
      devAccessGuard(devEnv, { isBrowserMode: isBrowserMode || isMock, isTunnel }),
      devInitData(devEnv, isBrowserMode && !isLocalTg),
      devApiGuard(devEnv, isBrowserMode, process.env.VITE_API_BASE_URL),

      // Writes public/RELEASE on every start; mock servers (preview hub) must not dirty worktrees.
      ...(isMock ? [] : [vitePluginCacheBuster()]),

      // Upload source maps only from CI with a token; local builds never reach Sentry.
      ...(process.env.SENTRY_AUTH_TOKEN && process.env.CI
        ? [sentryVitePlugin({
            authToken: process.env.SENTRY_AUTH_TOKEN,
            org: 'xpaid',
            project: 'javascript-react',
            // Never ship source maps: remove them from dist once uploaded (S4).
            sourcemaps: {
              filesToDeleteAfterUpload: ['./dist/**/*.map'],
            },
          })]
        : []),

      obfuscator({
        compact: true,
        transformObjectKeys: true,
        unicodeEscapeSequence: true,
        numbersToExpressions: true,
        shuffleStringArray: true,
        // Off: split string literals become concatenations, and a dynamic
        // import('pkg') with a non-literal specifier is no longer resolved by
        // Rollup, so the lazy chunk 404s at runtime (spec 005).
        splitStrings: false,
        stringArrayThreshold: 1,
        identifierNamesGenerator: 'hexadecimal',
        // String transforms turn `import('pkg')` into a non-literal, so Rollup
        // cannot bundle the package and the browser fails on a bare import.
        // Keep the dynamically imported wallet packages (spec 007) literal.
        reservedStrings: ['^@tronweb3/'],
      }),

      ViteImageOptimizer({
        test: /\.(jpe?g|png|gif|tiff|webp|svg|avif)$/i,

        include: undefined,
        // Animated WebP stickers: the optimizer keeps only the first frame.
        exclude: /\.webp$/i,

        includePublic: true,

        logStats: true,

        ansiColors: true,

        svg: {
          multipass: true,
          plugins: [
            {
              name: 'preset-default',
              params: {
                overrides: {
                  cleanupNumericValues: false,
                  removeViewBox: false,
                },
              },
            },
            'sortAttrs',
            {
              name: 'addAttributesToSVGElement',
              params: {
                attributes: [{ xmlns: 'http://www.w3.org/2000/svg' }],
              },
            },
          ],
        },

        png: {
          quality: 85, // Moderate quality to balance size and quality
        },

        jpeg: {
          quality: 85, // Moderate quality for reduced size
        },

        tiff: {
          quality: 85, // Moderate quality to reduce size
        },

        gif: {},

        webp: {
          lossless: true, // Use lossless compression for quality
        },

        avif: {
          lossless: true, // Use lossless compression for quality
        },

        cache: true,
        cacheLocation: './node_modules/.cache/vite-plugin-image-optimizer',
      }),
    ],

    resolve: {
      // The analytics module lives in lib/product-events: in dev every module is a URL,
      // and blockers drop URLs containing "analytics" (white screen). The old import
      // path keeps working through this alias.
      alias: [
        { find: /^@\/shared\/lib\/analytics$/, replacement: path.resolve(__dirname, './src/shared/lib/product-events/index.ts') },
        { find: /^@\//, replacement: `${path.resolve(__dirname, './src')}/` },
        { find: 'buffer', replacement: 'buffer' },
      ],
    },

    publicDir: './public',

    // `vite preview` would otherwise reuse server.proxy without devApiGuard checks.
    preview: { proxy: undefined },

    server: {
      host: isLocalTg ? '127.0.0.1' : (isBrowserMode || isMock) ? 'localhost' : true,
      ...(tls ? { https: { cert: tls.cert, key: tls.key } } : {}),
      // Vite skips its own Host check under HTTPS; devAccessGuard enforces hosts.
      allowedHosts: isTunnel
        ? ['.trycloudflare.com', '.ngrok-free.app', ...(devEnv.DEV_TUNNEL_HOST ? [devEnv.DEV_TUNNEL_HOST.trim()] : [])]
        : isBrowserMode ? undefined : ['.local'],
      fs: {
        // Vite 5 default deny list plus repo internals the dev server must not serve.
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.claude/**'],
      },
      // DEV_PORT: run a second dev server (another worktree) next to one on 5173.
      port,
      strictPort: true,
      hmr: isTunnel ? { clientPort: 443 } : undefined,
      // Dev only: forward /api to a local backend so the browser and a tunnelled
      // phone both reach it through this server (no CORS, no mixed content).
      proxy: devEnv.DEV_API_PROXY_TARGET && !isMock
        ? { '/api': { target: devEnv.DEV_API_PROXY_TARGET, changeOrigin: true } }
        : undefined,
    },
  }
})
