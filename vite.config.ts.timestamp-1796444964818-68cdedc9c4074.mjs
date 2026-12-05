// vite.config.ts
import path from "node:path";
import { vitePluginCacheBuster } from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/@piplup+vite-plugin-cache-buster@1.5.0_@piplup+cache-buster@1.5.0_@types+react@18.3.32__43742540f2d888aff1a59d75028da1f2/node_modules/@piplup/vite-plugin-cache-buster/index.cjs.mjs";
import { sentryVitePlugin } from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/@sentry+vite-plugin@3.6.1_supports-color@8.1.1/node_modules/@sentry/vite-plugin/dist/esm/index.mjs";
import basicSsl from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/@vitejs+plugin-basic-ssl@1.2.0_vite@5.4.21_@types+node@22.20.7_terser@5.51.4_/node_modules/@vitejs/plugin-basic-ssl/dist/index.mjs";
import react from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/@vitejs+plugin-react-swc@3.11.0_vite@5.4.21_@types+node@22.20.7_terser@5.51.4_/node_modules/@vitejs/plugin-react-swc/index.js";
import { obfuscator } from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/rollup-obfuscator@4.1.1_javascript-obfuscator@4.2.2_rollup@4.69.3/node_modules/rollup-obfuscator/dist/index.js";
import { defineConfig, loadEnv } from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/vite@5.4.21_@types+node@22.20.7_terser@5.51.4/node_modules/vite/dist/node/index.js";
import { ViteImageOptimizer } from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/vite-plugin-image-optimizer@1.1.9_vite@5.4.21_@types+node@22.20.7_terser@5.51.4_/node_modules/vite-plugin-image-optimizer/dist/index.mjs";
import tsconfigPaths from "file:///Users/deux/Projects/Monorepo/work/gasless-wallet/node_modules/.pnpm/vite-tsconfig-paths@4.3.2_supports-color@8.1.1_typescript@5.9.3_vite@5.4.21_@types+node@22.20.7_terser@5.51.4_/node_modules/vite-tsconfig-paths/dist/index.mjs";

// vite/dev-init-data.ts
import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";
function signInitData(botToken, fields) {
  const dataCheckString = Object.keys(fields).sort().map((key) => `${key}=${fields[key]}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}
function devInitData(env, isBrowserMode) {
  return {
    name: "gasless:dev-init-data",
    apply: "serve",
    transformIndexHtml() {
      if (!isBrowserMode || !env.DEV_BOT_TOKEN || isTruthy(env.DEV_TUNNEL))
        return [];
      const user = {
        id: Number(env.DEV_TG_USER_ID || 99999999),
        first_name: env.DEV_TG_FIRST_NAME || "Dev",
        username: env.DEV_TG_USERNAME || "gasless_dev",
        language_code: env.DEV_TG_LANGUAGE || "en",
        allows_write_to_pm: true
      };
      const fields = {
        auth_date: String(Math.floor(Date.now() / 1e3)),
        query_id: `dev-${Date.now()}`,
        user: JSON.stringify(user)
      };
      if (env.DEV_TG_START_PARAM)
        fields.start_param = env.DEV_TG_START_PARAM;
      const initData = signInitData(env.DEV_BOT_TOKEN, fields);
      return [{
        tag: "script",
        injectTo: "head-prepend",
        children: `window.__GASLESS_DEV_INIT_DATA__=${JSON.stringify(initData)};`
      }];
    }
  };
}
var LOCAL_HOST = /^(?:localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/;
function assertLocal(name, value) {
  let host;
  try {
    host = new URL(value).hostname;
  } catch {
    throw new Error(`${name} is not a valid URL: "${value}". See docs/dev-setup.md.`);
  }
  if (!LOCAL_HOST.test(host))
    throw new Error(`${name} must be a local or private address, got "${host}". See docs/dev-setup.md.`);
}
function devApiGuard(env, isBrowserMode, apiBaseUrl) {
  return {
    name: "gasless:dev-api-guard",
    apply: "serve",
    configResolved() {
      if (env.DEV_API_PROXY_TARGET)
        assertLocal("DEV_API_PROXY_TARGET", env.DEV_API_PROXY_TARGET);
      if (isBrowserMode && apiBaseUrl)
        assertLocal("VITE_API_BASE_URL (browser mode)", apiBaseUrl);
    },
    configureServer(server) {
      if (!isBrowserMode || env.DEV_API_PROXY_TARGET)
        return;
      server.middlewares.use("/api", (_req, res) => {
        res.statusCode = 502;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ message: "No backend: set DEV_API_PROXY_TARGET in .env.browser.local" }));
      });
    }
  };
}
var LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
function isTruthy(value) {
  return value === "1" || value?.toLowerCase() === "true" || value?.toLowerCase() === "yes";
}
function isValidInitData(raw, botToken) {
  const params = new URLSearchParams(raw);
  const hash = params.get("hash");
  if (!hash)
    return false;
  params.delete("hash");
  const dataCheckString = Array.from(params.keys()).sort().map((k) => `${k}=${params.get(k)}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  return expected.length === hash.length && timingSafeEqual(Buffer.from(expected), Buffer.from(hash));
}
function devAccessGuard(env, opts) {
  const tunnelHost = /\.(?:trycloudflare\.com|ngrok-free\.app)$/i;
  const lanHost = /^(?:[\w-]+\.local|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?::\d+)?$/i;
  return {
    name: "gasless:dev-access-guard",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const host = String(req.headers.host ?? req.headers[":authority"] ?? "");
        const hostname = host.replace(/:\d+$/, "");
        const allowed = LOOPBACK_HOST.test(host) || opts.isTunnel && tunnelHost.test(hostname) || !opts.isBrowserMode && !opts.isTunnel && lanHost.test(host);
        if (!allowed) {
          res.statusCode = 403;
          res.end("Host not allowed by dev server (see docs/dev-setup.md)");
          return;
        }
        if (req.url?.startsWith("/__open-in-editor")) {
          res.statusCode = 403;
          res.end("Disabled");
          return;
        }
        if (opts.isTunnel && req.url?.startsWith("/api")) {
          const auth = req.headers.authorization ?? "";
          const raw = auth.startsWith("tma ") ? auth.slice(4) : "";
          if (!env.DEV_BOT_TOKEN || !raw || !isValidInitData(raw, env.DEV_BOT_TOKEN)) {
            res.statusCode = 401;
            res.end("Tunnel /api requires Telegram initData signed by the dev bot");
            return;
          }
        }
        next();
      });
    }
  };
}

// vite.config.ts
var __vite_injected_original_dirname = "/Users/deux/Projects/Monorepo/work/gasless-wallet/apps/miniapp";
var vite_config_default = defineConfig(({ mode }) => {
  process.env = { ...process.env, ...loadEnv(mode, process.cwd()) };
  const devEnv = loadEnv(mode, process.cwd(), "DEV_");
  const isTunnel = isTruthy(devEnv.DEV_TUNNEL);
  const isBrowserMode = mode === "browser";
  return {
    build: {
      sourcemap: true,
      outDir: "dist",
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (id.includes("node_modules")) {
              return "vendor";
            }
          }
        }
      }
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
      basicSsl(),
      // Dev only: signed initData for running outside Telegram. See docs/dev-setup.md.
      devAccessGuard(devEnv, { isBrowserMode, isTunnel }),
      devInitData(devEnv, isBrowserMode),
      devApiGuard(devEnv, isBrowserMode, process.env.VITE_API_BASE_URL),
      vitePluginCacheBuster(),
      sentryVitePlugin({
        authToken: process.env.SENTRY_AUTH_TOKEN,
        org: "xpaid",
        project: "javascript-react"
      }),
      obfuscator({
        compact: true,
        transformObjectKeys: true,
        unicodeEscapeSequence: true,
        numbersToExpressions: true,
        shuffleStringArray: true,
        splitStrings: true,
        stringArrayThreshold: 1,
        identifierNamesGenerator: "hexadecimal"
      }),
      ViteImageOptimizer({
        test: /\.(jpe?g|png|gif|tiff|webp|svg|avif)$/i,
        include: void 0,
        exclude: void 0,
        includePublic: true,
        logStats: true,
        ansiColors: true,
        svg: {
          multipass: true,
          plugins: [
            {
              name: "preset-default",
              params: {
                overrides: {
                  cleanupNumericValues: false,
                  removeViewBox: false
                }
              }
            },
            "sortAttrs",
            {
              name: "addAttributesToSVGElement",
              params: {
                attributes: [{ xmlns: "http://www.w3.org/2000/svg" }]
              }
            }
          ]
        },
        png: {
          quality: 85
          // Moderate quality to balance size and quality
        },
        jpeg: {
          quality: 85
          // Moderate quality for reduced size
        },
        tiff: {
          quality: 85
          // Moderate quality to reduce size
        },
        gif: {},
        webp: {
          lossless: true
          // Use lossless compression for quality
        },
        avif: {
          lossless: true
          // Use lossless compression for quality
        },
        cache: true,
        cacheLocation: "./node_modules/.cache/vite-plugin-image-optimizer"
      })
    ],
    resolve: {
      alias: {
        "@": path.resolve(__vite_injected_original_dirname, "./src"),
        "buffer": "buffer"
      }
    },
    publicDir: "./public",
    // `vite preview` would otherwise reuse server.proxy without devApiGuard checks.
    preview: { proxy: void 0 },
    server: {
      host: isBrowserMode ? "localhost" : true,
      // Vite skips its own Host check under HTTPS; devAccessGuard enforces hosts.
      allowedHosts: isTunnel ? [".trycloudflare.com", ".ngrok-free.app"] : isBrowserMode ? void 0 : [".local"],
      fs: {
        // Vite 5 default deny list plus repo internals the dev server must not serve.
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.claude/**"]
      },
      port: 5173,
      strictPort: true,
      hmr: isTunnel ? { clientPort: 443 } : void 0,
      // Dev only: forward /api to a local backend so the browser and a tunnelled
      // phone both reach it through this server (no CORS, no mixed content).
      proxy: devEnv.DEV_API_PROXY_TARGET ? { "/api": { target: devEnv.DEV_API_PROXY_TARGET, changeOrigin: true } } : void 0
    }
  };
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiLCAidml0ZS9kZXYtaW5pdC1kYXRhLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiL1VzZXJzL2RldXgvUHJvamVjdHMvTW9ub3JlcG8vd29yay9nYXNsZXNzLXdhbGxldC9hcHBzL21pbmlhcHBcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIi9Vc2Vycy9kZXV4L1Byb2plY3RzL01vbm9yZXBvL3dvcmsvZ2FzbGVzcy13YWxsZXQvYXBwcy9taW5pYXBwL3ZpdGUuY29uZmlnLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9Vc2Vycy9kZXV4L1Byb2plY3RzL01vbm9yZXBvL3dvcmsvZ2FzbGVzcy13YWxsZXQvYXBwcy9taW5pYXBwL3ZpdGUuY29uZmlnLnRzXCI7LyogZXNsaW50LWRpc2FibGUgbm9kZS9wcmVmZXItZ2xvYmFsL3Byb2Nlc3MgKi9cbmltcG9ydCBwYXRoIGZyb20gJ25vZGU6cGF0aCdcbmltcG9ydCB7IHZpdGVQbHVnaW5DYWNoZUJ1c3RlciB9IGZyb20gJ0BwaXBsdXAvdml0ZS1wbHVnaW4tY2FjaGUtYnVzdGVyJ1xuaW1wb3J0IHsgc2VudHJ5Vml0ZVBsdWdpbiB9IGZyb20gJ0BzZW50cnkvdml0ZS1wbHVnaW4nXG5pbXBvcnQgYmFzaWNTc2wgZnJvbSAnQHZpdGVqcy9wbHVnaW4tYmFzaWMtc3NsJ1xuaW1wb3J0IHJlYWN0IGZyb20gJ0B2aXRlanMvcGx1Z2luLXJlYWN0LXN3YydcbmltcG9ydCB7IG9iZnVzY2F0b3IgfSBmcm9tICdyb2xsdXAtb2JmdXNjYXRvcidcblxuaW1wb3J0IHsgZGVmaW5lQ29uZmlnLCBsb2FkRW52IH0gZnJvbSAndml0ZSdcbmltcG9ydCB7IFZpdGVJbWFnZU9wdGltaXplciB9IGZyb20gJ3ZpdGUtcGx1Z2luLWltYWdlLW9wdGltaXplcidcbmltcG9ydCB0c2NvbmZpZ1BhdGhzIGZyb20gJ3ZpdGUtdHNjb25maWctcGF0aHMnXG5pbXBvcnQgeyBkZXZBY2Nlc3NHdWFyZCwgZGV2QXBpR3VhcmQsIGRldkluaXREYXRhLCBpc1RydXRoeSB9IGZyb20gJy4vdml0ZS9kZXYtaW5pdC1kYXRhJ1xuXG4vLyBodHRwczovL3ZpdGVqcy5kZXYvY29uZmlnL1xuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKCh7IG1vZGUgfSkgPT4ge1xuICBwcm9jZXNzLmVudiA9IHsgLi4ucHJvY2Vzcy5lbnYsIC4uLmxvYWRFbnYobW9kZSwgcHJvY2Vzcy5jd2QoKSkgfVxuICAvLyBOb24tVklURV8gdmFyaWFibGVzIChERVZfKikgc3RheSBvbiB0aGUgZGV2IHNlcnZlciBhbmQgbmV2ZXIgcmVhY2ggdGhlIGJ1bmRsZS5cbiAgY29uc3QgZGV2RW52ID0gbG9hZEVudihtb2RlLCBwcm9jZXNzLmN3ZCgpLCAnREVWXycpXG4gIC8vIFNldCBERVZfVFVOTkVMPTEgd2hlbiB0aGUgZGV2IHNlcnZlciBpcyBvcGVuZWQgdGhyb3VnaCBjbG91ZGZsYXJlZC9uZ3JvayAoSFRUUFMgb24gNDQzKS5cbiAgY29uc3QgaXNUdW5uZWwgPSBpc1RydXRoeShkZXZFbnYuREVWX1RVTk5FTClcbiAgLy8gQnJvd3Nlci90dW5uZWwgbW9kZXMgbGlzdGVuIG9uIGxvY2FsaG9zdCBvbmx5IChjbG91ZGZsYXJlZCBjb25uZWN0cyBsb2NhbGx5KS5cbiAgLy8gQ2xhc3NpYyBgbnBtIHJ1biBkZXZgIGtlZXBzIExBTiBhY2Nlc3MgZm9yIHBob25lcyBvbiB0aGUgc2FtZSBuZXR3b3JrLlxuICBjb25zdCBpc0Jyb3dzZXJNb2RlID0gbW9kZSA9PT0gJ2Jyb3dzZXInXG5cbiAgcmV0dXJuIHtcbiAgICBidWlsZDoge1xuICAgICAgc291cmNlbWFwOiB0cnVlLFxuICAgICAgb3V0RGlyOiAnZGlzdCcsXG4gICAgICByb2xsdXBPcHRpb25zOiB7XG4gICAgICAgIG91dHB1dDoge1xuICAgICAgICAgIG1hbnVhbENodW5rczogKGlkKSA9PiB7XG4gICAgICAgICAgICBpZiAoaWQuaW5jbHVkZXMoJ25vZGVfbW9kdWxlcycpKSB7XG4gICAgICAgICAgICAgIHJldHVybiAndmVuZG9yJ1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0sXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgIH0sXG5cbiAgICBwbHVnaW5zOiBbXG4gICAgICAvLyBBbGxvd3MgdXNpbmcgUmVhY3QgZGV2IHNlcnZlciBhbG9uZyB3aXRoIGJ1aWxkaW5nIGEgUmVhY3QgYXBwbGljYXRpb24gd2l0aCBWaXRlLlxuICAgICAgLy8gaHR0cHM6Ly9ucG1qcy5jb20vcGFja2FnZS9Adml0ZWpzL3BsdWdpbi1yZWFjdC1zd2NcbiAgICAgIHJlYWN0KCksXG4gICAgICAvLyBBbGxvd3MgdXNpbmcgdGhlIGNvbXBpbGVyT3B0aW9ucy5wYXRocyBwcm9wZXJ0eSBpbiB0c2NvbmZpZy5qc29uLlxuICAgICAgLy8gaHR0cHM6Ly93d3cubnBtanMuY29tL3BhY2thZ2Uvdml0ZS10c2NvbmZpZy1wYXRoc1xuICAgICAgdHNjb25maWdQYXRocygpLFxuICAgICAgLy8gQWxsb3dzIHVzaW5nIHNlbGYtc2lnbmVkIGNlcnRpZmljYXRlcyB0byBydW4gdGhlIGRldiBzZXJ2ZXIgdXNpbmcgSFRUUFMuXG4gICAgICAvLyBodHRwczovL3d3dy5ucG1qcy5jb20vcGFja2FnZS9Adml0ZWpzL3BsdWdpbi1iYXNpYy1zc2xcbiAgICAgIGJhc2ljU3NsKCksXG5cbiAgICAgIC8vIERldiBvbmx5OiBzaWduZWQgaW5pdERhdGEgZm9yIHJ1bm5pbmcgb3V0c2lkZSBUZWxlZ3JhbS4gU2VlIGRvY3MvZGV2LXNldHVwLm1kLlxuICAgICAgZGV2QWNjZXNzR3VhcmQoZGV2RW52LCB7IGlzQnJvd3Nlck1vZGUsIGlzVHVubmVsIH0pLFxuICAgICAgZGV2SW5pdERhdGEoZGV2RW52LCBpc0Jyb3dzZXJNb2RlKSxcbiAgICAgIGRldkFwaUd1YXJkKGRldkVudiwgaXNCcm93c2VyTW9kZSwgcHJvY2Vzcy5lbnYuVklURV9BUElfQkFTRV9VUkwpLFxuXG4gICAgICB2aXRlUGx1Z2luQ2FjaGVCdXN0ZXIoKSxcblxuICAgICAgc2VudHJ5Vml0ZVBsdWdpbih7XG4gICAgICAgIGF1dGhUb2tlbjogcHJvY2Vzcy5lbnYuU0VOVFJZX0FVVEhfVE9LRU4sXG4gICAgICAgIG9yZzogJ3hwYWlkJyxcbiAgICAgICAgcHJvamVjdDogJ2phdmFzY3JpcHQtcmVhY3QnLFxuICAgICAgfSksXG5cbiAgICAgIG9iZnVzY2F0b3Ioe1xuICAgICAgICBjb21wYWN0OiB0cnVlLFxuICAgICAgICB0cmFuc2Zvcm1PYmplY3RLZXlzOiB0cnVlLFxuICAgICAgICB1bmljb2RlRXNjYXBlU2VxdWVuY2U6IHRydWUsXG4gICAgICAgIG51bWJlcnNUb0V4cHJlc3Npb25zOiB0cnVlLFxuICAgICAgICBzaHVmZmxlU3RyaW5nQXJyYXk6IHRydWUsXG4gICAgICAgIHNwbGl0U3RyaW5nczogdHJ1ZSxcbiAgICAgICAgc3RyaW5nQXJyYXlUaHJlc2hvbGQ6IDEsXG4gICAgICAgIGlkZW50aWZpZXJOYW1lc0dlbmVyYXRvcjogJ2hleGFkZWNpbWFsJyxcbiAgICAgIH0pLFxuXG4gICAgICBWaXRlSW1hZ2VPcHRpbWl6ZXIoe1xuICAgICAgICB0ZXN0OiAvXFwuKGpwZT9nfHBuZ3xnaWZ8dGlmZnx3ZWJwfHN2Z3xhdmlmKSQvaSxcblxuICAgICAgICBpbmNsdWRlOiB1bmRlZmluZWQsXG4gICAgICAgIGV4Y2x1ZGU6IHVuZGVmaW5lZCxcblxuICAgICAgICBpbmNsdWRlUHVibGljOiB0cnVlLFxuXG4gICAgICAgIGxvZ1N0YXRzOiB0cnVlLFxuXG4gICAgICAgIGFuc2lDb2xvcnM6IHRydWUsXG5cbiAgICAgICAgc3ZnOiB7XG4gICAgICAgICAgbXVsdGlwYXNzOiB0cnVlLFxuICAgICAgICAgIHBsdWdpbnM6IFtcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgbmFtZTogJ3ByZXNldC1kZWZhdWx0JyxcbiAgICAgICAgICAgICAgcGFyYW1zOiB7XG4gICAgICAgICAgICAgICAgb3ZlcnJpZGVzOiB7XG4gICAgICAgICAgICAgICAgICBjbGVhbnVwTnVtZXJpY1ZhbHVlczogZmFsc2UsXG4gICAgICAgICAgICAgICAgICByZW1vdmVWaWV3Qm94OiBmYWxzZSxcbiAgICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgICdzb3J0QXR0cnMnLFxuICAgICAgICAgICAge1xuICAgICAgICAgICAgICBuYW1lOiAnYWRkQXR0cmlidXRlc1RvU1ZHRWxlbWVudCcsXG4gICAgICAgICAgICAgIHBhcmFtczoge1xuICAgICAgICAgICAgICAgIGF0dHJpYnV0ZXM6IFt7IHhtbG5zOiAnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIH1dLFxuICAgICAgICAgICAgICB9LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICBdLFxuICAgICAgICB9LFxuXG4gICAgICAgIHBuZzoge1xuICAgICAgICAgIHF1YWxpdHk6IDg1LCAvLyBNb2RlcmF0ZSBxdWFsaXR5IHRvIGJhbGFuY2Ugc2l6ZSBhbmQgcXVhbGl0eVxuICAgICAgICB9LFxuXG4gICAgICAgIGpwZWc6IHtcbiAgICAgICAgICBxdWFsaXR5OiA4NSwgLy8gTW9kZXJhdGUgcXVhbGl0eSBmb3IgcmVkdWNlZCBzaXplXG4gICAgICAgIH0sXG5cbiAgICAgICAgdGlmZjoge1xuICAgICAgICAgIHF1YWxpdHk6IDg1LCAvLyBNb2RlcmF0ZSBxdWFsaXR5IHRvIHJlZHVjZSBzaXplXG4gICAgICAgIH0sXG5cbiAgICAgICAgZ2lmOiB7fSxcblxuICAgICAgICB3ZWJwOiB7XG4gICAgICAgICAgbG9zc2xlc3M6IHRydWUsIC8vIFVzZSBsb3NzbGVzcyBjb21wcmVzc2lvbiBmb3IgcXVhbGl0eVxuICAgICAgICB9LFxuXG4gICAgICAgIGF2aWY6IHtcbiAgICAgICAgICBsb3NzbGVzczogdHJ1ZSwgLy8gVXNlIGxvc3NsZXNzIGNvbXByZXNzaW9uIGZvciBxdWFsaXR5XG4gICAgICAgIH0sXG5cbiAgICAgICAgY2FjaGU6IHRydWUsXG4gICAgICAgIGNhY2hlTG9jYXRpb246ICcuL25vZGVfbW9kdWxlcy8uY2FjaGUvdml0ZS1wbHVnaW4taW1hZ2Utb3B0aW1pemVyJyxcbiAgICAgIH0pLFxuICAgIF0sXG5cbiAgICByZXNvbHZlOiB7XG4gICAgICBhbGlhczoge1xuICAgICAgICAnQCc6IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuL3NyYycpLFxuICAgICAgICAnYnVmZmVyJzogJ2J1ZmZlcicsXG4gICAgICB9LFxuICAgIH0sXG5cbiAgICBwdWJsaWNEaXI6ICcuL3B1YmxpYycsXG5cbiAgICAvLyBgdml0ZSBwcmV2aWV3YCB3b3VsZCBvdGhlcndpc2UgcmV1c2Ugc2VydmVyLnByb3h5IHdpdGhvdXQgZGV2QXBpR3VhcmQgY2hlY2tzLlxuICAgIHByZXZpZXc6IHsgcHJveHk6IHVuZGVmaW5lZCB9LFxuXG4gICAgc2VydmVyOiB7XG4gICAgICBob3N0OiBpc0Jyb3dzZXJNb2RlID8gJ2xvY2FsaG9zdCcgOiB0cnVlLFxuICAgICAgLy8gVml0ZSBza2lwcyBpdHMgb3duIEhvc3QgY2hlY2sgdW5kZXIgSFRUUFM7IGRldkFjY2Vzc0d1YXJkIGVuZm9yY2VzIGhvc3RzLlxuICAgICAgYWxsb3dlZEhvc3RzOiBpc1R1bm5lbCA/IFsnLnRyeWNsb3VkZmxhcmUuY29tJywgJy5uZ3Jvay1mcmVlLmFwcCddIDogaXNCcm93c2VyTW9kZSA/IHVuZGVmaW5lZCA6IFsnLmxvY2FsJ10sXG4gICAgICBmczoge1xuICAgICAgICAvLyBWaXRlIDUgZGVmYXVsdCBkZW55IGxpc3QgcGx1cyByZXBvIGludGVybmFscyB0aGUgZGV2IHNlcnZlciBtdXN0IG5vdCBzZXJ2ZS5cbiAgICAgICAgZGVueTogWycuZW52JywgJy5lbnYuKicsICcqLntjcnQscGVtfScsICcqKi8uZ2l0LyoqJywgJyoqLy5jbGF1ZGUvKionXSxcbiAgICAgIH0sXG4gICAgICBwb3J0OiA1MTczLFxuICAgICAgc3RyaWN0UG9ydDogdHJ1ZSxcbiAgICAgIGhtcjogaXNUdW5uZWwgPyB7IGNsaWVudFBvcnQ6IDQ0MyB9IDogdW5kZWZpbmVkLFxuICAgICAgLy8gRGV2IG9ubHk6IGZvcndhcmQgL2FwaSB0byBhIGxvY2FsIGJhY2tlbmQgc28gdGhlIGJyb3dzZXIgYW5kIGEgdHVubmVsbGVkXG4gICAgICAvLyBwaG9uZSBib3RoIHJlYWNoIGl0IHRocm91Z2ggdGhpcyBzZXJ2ZXIgKG5vIENPUlMsIG5vIG1peGVkIGNvbnRlbnQpLlxuICAgICAgcHJveHk6IGRldkVudi5ERVZfQVBJX1BST1hZX1RBUkdFVFxuICAgICAgICA/IHsgJy9hcGknOiB7IHRhcmdldDogZGV2RW52LkRFVl9BUElfUFJPWFlfVEFSR0VULCBjaGFuZ2VPcmlnaW46IHRydWUgfSB9XG4gICAgICAgIDogdW5kZWZpbmVkLFxuICAgIH0sXG4gIH1cbn0pXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIi9Vc2Vycy9kZXV4L1Byb2plY3RzL01vbm9yZXBvL3dvcmsvZ2FzbGVzcy13YWxsZXQvYXBwcy9taW5pYXBwL3ZpdGVcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIi9Vc2Vycy9kZXV4L1Byb2plY3RzL01vbm9yZXBvL3dvcmsvZ2FzbGVzcy13YWxsZXQvYXBwcy9taW5pYXBwL3ZpdGUvZGV2LWluaXQtZGF0YS50c1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vVXNlcnMvZGV1eC9Qcm9qZWN0cy9Nb25vcmVwby93b3JrL2dhc2xlc3Mtd2FsbGV0L2FwcHMvbWluaWFwcC92aXRlL2Rldi1pbml0LWRhdGEudHNcIjsvKipcbiAqIFZpdGUgZGV2LXNlcnZlciBwbHVnaW46IGluamVjdHMgdmFsaWRseSBzaWduZWQgVGVsZWdyYW0gaW5pdERhdGEgaW50b1xuICogaW5kZXguaHRtbCBzbyB0aGUgYXBwIGNhbiBydW4gaW4gYSBub3JtYWwgYnJvd3NlciBhZ2FpbnN0IGEgbG9jYWwgYmFja2VuZC5cbiAqXG4gKiBSdW5zIG9ubHkgaW4gYHZpdGUgc2VydmVgIGFuZCBvbmx5IHdoZW4gREVWX0JPVF9UT0tFTiBpcyBzZXQuIFRoZSB0b2tlbiBpc1xuICogcmVhZCBvbiB0aGUgc2VydmVyOyBpdCBpcyBuZXZlciBwdXQgaW50byB0aGUgY2xpZW50IGJ1bmRsZSAobm8gVklURV8gcHJlZml4KS5cbiAqIFRoZSBwYWdlIHJlY2VpdmVzIG9ubHkgdGhlIHNpZ25lZCBpbml0RGF0YSBzdHJpbmcsIGJ1aWx0IGZyZXNoIG9uIGV2ZXJ5IHBhZ2VcbiAqIGxvYWQgc28gYXV0aF9kYXRlIHN0YXlzIGN1cnJlbnQuXG4gKlxuICogU2lnbmluZyBmb2xsb3dzIGh0dHBzOi8vY29yZS50ZWxlZ3JhbS5vcmcvYm90cy93ZWJhcHBzI3ZhbGlkYXRpbmctZGF0YS1yZWNlaXZlZC12aWEtdGhlLW1pbmktYXBwXG4gKiAgIHNlY3JldCA9IEhNQUNfU0hBMjU2KGtleSA9IFwiV2ViQXBwRGF0YVwiLCBtZXNzYWdlID0gYm90X3Rva2VuKVxuICogICBoYXNoICAgPSBoZXgoSE1BQ19TSEEyNTYoa2V5ID0gc2VjcmV0LCBtZXNzYWdlID0gZGF0YV9jaGVja19zdHJpbmcpKVxuICogICBkYXRhX2NoZWNrX3N0cmluZyA9IHNvcnRlZCBcImtleT12YWx1ZVwiIHBhaXJzIChoYXNoIGV4Y2x1ZGVkKSBqb2luZWQgYnkgXCJcXG5cIlxuICpcbiAqIFVzZSBhIHNlcGFyYXRlIGRldiBib3QgdG9rZW4sIG5ldmVyIHRoZSBwcm9kdWN0aW9uIGJvdCB0b2tlbjogYW55b25lIHdobyBjYW5cbiAqIGxvYWQgdGhlIGRldiBwYWdlIHJlY2VpdmVzIGluaXREYXRhIHRoZSBiYWNrZW5kIHdpbGwgdHJ1c3QuIEZvciB0aGF0IHJlYXNvblxuICogbm90aGluZyBpcyBpbmplY3RlZCBpbiB0dW5uZWwgbW9kZSAoREVWX1RVTk5FTD0xKTogdGhlcmUsIHJlYWwgVGVsZWdyYW1cbiAqIHN1cHBsaWVzIGluaXREYXRhLCBhbmQgYSBzdHJhbmdlciBvcGVuaW5nIHRoZSB0dW5uZWwgVVJMIGdldHMgbm8gc2Vzc2lvbi5cbiAqIEluIGJyb3dzZXIgbW9kZSB0aGUgc2VydmVyIGxpc3RlbnMgb24gbG9jYWxob3N0IG9ubHkuXG4gKi9cbmltcG9ydCB0eXBlIHsgUGx1Z2luIH0gZnJvbSAndml0ZSdcbmltcG9ydCB7IEJ1ZmZlciB9IGZyb20gJ25vZGU6YnVmZmVyJ1xuaW1wb3J0IHsgY3JlYXRlSG1hYywgdGltaW5nU2FmZUVxdWFsIH0gZnJvbSAnbm9kZTpjcnlwdG8nXG5cbmV4cG9ydCBpbnRlcmZhY2UgRGV2SW5pdERhdGFFbnYge1xuICBERVZfVFVOTkVMPzogc3RyaW5nXG4gIERFVl9BUElfUFJPWFlfVEFSR0VUPzogc3RyaW5nXG4gIERFVl9CT1RfVE9LRU4/OiBzdHJpbmdcbiAgREVWX1RHX1VTRVJfSUQ/OiBzdHJpbmdcbiAgREVWX1RHX1VTRVJOQU1FPzogc3RyaW5nXG4gIERFVl9UR19GSVJTVF9OQU1FPzogc3RyaW5nXG4gIERFVl9UR19MQU5HVUFHRT86IHN0cmluZ1xuICBERVZfVEdfU1RBUlRfUEFSQU0/OiBzdHJpbmdcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNpZ25Jbml0RGF0YShib3RUb2tlbjogc3RyaW5nLCBmaWVsZHM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4pOiBzdHJpbmcge1xuICBjb25zdCBkYXRhQ2hlY2tTdHJpbmcgPSBPYmplY3Qua2V5cyhmaWVsZHMpXG4gICAgLnNvcnQoKVxuICAgIC5tYXAoa2V5ID0+IGAke2tleX09JHtmaWVsZHNba2V5XX1gKVxuICAgIC5qb2luKCdcXG4nKVxuICBjb25zdCBzZWNyZXQgPSBjcmVhdGVIbWFjKCdzaGEyNTYnLCAnV2ViQXBwRGF0YScpLnVwZGF0ZShib3RUb2tlbikuZGlnZXN0KClcbiAgY29uc3QgaGFzaCA9IGNyZWF0ZUhtYWMoJ3NoYTI1NicsIHNlY3JldCkudXBkYXRlKGRhdGFDaGVja1N0cmluZykuZGlnZXN0KCdoZXgnKVxuICByZXR1cm4gbmV3IFVSTFNlYXJjaFBhcmFtcyh7IC4uLmZpZWxkcywgaGFzaCB9KS50b1N0cmluZygpXG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkZXZJbml0RGF0YShlbnY6IERldkluaXREYXRhRW52LCBpc0Jyb3dzZXJNb2RlOiBib29sZWFuKTogUGx1Z2luIHtcbiAgcmV0dXJuIHtcbiAgICBuYW1lOiAnZ2FzbGVzczpkZXYtaW5pdC1kYXRhJyxcbiAgICBhcHBseTogJ3NlcnZlJyxcbiAgICB0cmFuc2Zvcm1JbmRleEh0bWwoKSB7XG4gICAgICAvLyBPbmx5IGluIGJyb3dzZXIgbW9kZSAobG9jYWxob3N0LW9ubHkgc2VydmVyKS4gTmV2ZXIgaW4gY2xhc3NpYyBgbnBtIHJ1biBkZXZgLFxuICAgICAgLy8gd2hpY2ggbGlzdGVucyBvbiB0aGUgTEFOLCBhbmQgbmV2ZXIgaW4gdHVubmVsIG1vZGUuXG4gICAgICBpZiAoIWlzQnJvd3Nlck1vZGUgfHwgIWVudi5ERVZfQk9UX1RPS0VOIHx8IGlzVHJ1dGh5KGVudi5ERVZfVFVOTkVMKSlcbiAgICAgICAgcmV0dXJuIFtdXG5cbiAgICAgIGNvbnN0IHVzZXIgPSB7XG4gICAgICAgIGlkOiBOdW1iZXIoZW52LkRFVl9UR19VU0VSX0lEIHx8IDk5OTk5OTk5KSxcbiAgICAgICAgZmlyc3RfbmFtZTogZW52LkRFVl9UR19GSVJTVF9OQU1FIHx8ICdEZXYnLFxuICAgICAgICB1c2VybmFtZTogZW52LkRFVl9UR19VU0VSTkFNRSB8fCAnZ2FzbGVzc19kZXYnLFxuICAgICAgICBsYW5ndWFnZV9jb2RlOiBlbnYuREVWX1RHX0xBTkdVQUdFIHx8ICdlbicsXG4gICAgICAgIGFsbG93c193cml0ZV90b19wbTogdHJ1ZSxcbiAgICAgIH1cbiAgICAgIGNvbnN0IGZpZWxkczogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgICAgICAgYXV0aF9kYXRlOiBTdHJpbmcoTWF0aC5mbG9vcihEYXRlLm5vdygpIC8gMTAwMCkpLFxuICAgICAgICBxdWVyeV9pZDogYGRldi0ke0RhdGUubm93KCl9YCxcbiAgICAgICAgdXNlcjogSlNPTi5zdHJpbmdpZnkodXNlciksXG4gICAgICB9XG4gICAgICBpZiAoZW52LkRFVl9UR19TVEFSVF9QQVJBTSlcbiAgICAgICAgZmllbGRzLnN0YXJ0X3BhcmFtID0gZW52LkRFVl9UR19TVEFSVF9QQVJBTVxuXG4gICAgICBjb25zdCBpbml0RGF0YSA9IHNpZ25Jbml0RGF0YShlbnYuREVWX0JPVF9UT0tFTiwgZmllbGRzKVxuICAgICAgcmV0dXJuIFt7XG4gICAgICAgIHRhZzogJ3NjcmlwdCcsXG4gICAgICAgIGluamVjdFRvOiAnaGVhZC1wcmVwZW5kJyxcbiAgICAgICAgY2hpbGRyZW46IGB3aW5kb3cuX19HQVNMRVNTX0RFVl9JTklUX0RBVEFfXz0ke0pTT04uc3RyaW5naWZ5KGluaXREYXRhKX07YCxcbiAgICAgIH1dXG4gICAgfSxcbiAgfVxufVxuXG5jb25zdCBMT0NBTF9IT1NUID0gL14oPzpsb2NhbGhvc3R8MTI3XFwuXFxkK1xcLlxcZCtcXC5cXGQrfFxcWzo6MVxcXXwxMFxcLlxcZCtcXC5cXGQrXFwuXFxkK3wxOTJcXC4xNjhcXC5cXGQrXFwuXFxkK3wxNzJcXC4oPzoxWzYtOV18MlxcZHwzWzAxXSlcXC5cXGQrXFwuXFxkKykkL1xuXG4vKipcbiAqIERldi1zZXJ2ZXIgZ3VhcmQgZm9yIHRoZSAvYXBpIHByb3h5LlxuICogLSBSZWZ1c2VzIHRvIHN0YXJ0IHdoZW4gREVWX0FQSV9QUk9YWV9UQVJHRVQgaXMgbm90IGEgbG9jYWwgb3IgcHJpdmF0ZSBhZGRyZXNzLFxuICogICBzbyBkZXYtc2lnbmVkIHNlc3Npb25zIGFyZSBuZXZlciBmb3J3YXJkZWQgdG8gYSBzaGFyZWQgb3IgcHJvZHVjdGlvbiBiYWNrZW5kLlxuICogLSBJbiBicm93c2VyIG1vZGUgd2l0aG91dCBhIHByb3h5IHRhcmdldCwgYW5zd2VycyAvYXBpIHdpdGggNTAyIGluc3RlYWQgb2YgdGhlXG4gKiAgIFNQQSBmYWxsYmFjayAoaW5kZXguaHRtbCB3aXRoIDIwMCksIHdoaWNoIHRoZSBhcHAgd291bGQgbWlzcmVhZCBhcyBkYXRhLlxuICovXG5mdW5jdGlvbiBhc3NlcnRMb2NhbChuYW1lOiBzdHJpbmcsIHZhbHVlOiBzdHJpbmcpIHtcbiAgbGV0IGhvc3Q6IHN0cmluZ1xuICB0cnkge1xuICAgIGhvc3QgPSBuZXcgVVJMKHZhbHVlKS5ob3N0bmFtZVxuICB9XG4gIGNhdGNoIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoYCR7bmFtZX0gaXMgbm90IGEgdmFsaWQgVVJMOiBcIiR7dmFsdWV9XCIuIFNlZSBkb2NzL2Rldi1zZXR1cC5tZC5gKVxuICB9XG4gIGlmICghTE9DQUxfSE9TVC50ZXN0KGhvc3QpKVxuICAgIHRocm93IG5ldyBFcnJvcihgJHtuYW1lfSBtdXN0IGJlIGEgbG9jYWwgb3IgcHJpdmF0ZSBhZGRyZXNzLCBnb3QgXCIke2hvc3R9XCIuIFNlZSBkb2NzL2Rldi1zZXR1cC5tZC5gKVxufVxuXG5leHBvcnQgZnVuY3Rpb24gZGV2QXBpR3VhcmQoZW52OiBEZXZJbml0RGF0YUVudiwgaXNCcm93c2VyTW9kZTogYm9vbGVhbiwgYXBpQmFzZVVybD86IHN0cmluZyk6IFBsdWdpbiB7XG4gIHJldHVybiB7XG4gICAgbmFtZTogJ2dhc2xlc3M6ZGV2LWFwaS1ndWFyZCcsXG4gICAgYXBwbHk6ICdzZXJ2ZScsXG4gICAgY29uZmlnUmVzb2x2ZWQoKSB7XG4gICAgICBpZiAoZW52LkRFVl9BUElfUFJPWFlfVEFSR0VUKVxuICAgICAgICBhc3NlcnRMb2NhbCgnREVWX0FQSV9QUk9YWV9UQVJHRVQnLCBlbnYuREVWX0FQSV9QUk9YWV9UQVJHRVQpXG4gICAgICAvLyBJbiBicm93c2VyIG1vZGUgdGhlIHBhZ2UgY2FycmllcyBkZXYtc2lnbmVkIGluaXREYXRhOiBpdCBtdXN0IG9ubHkgdGFsa1xuICAgICAgLy8gdG8gdGhlIHByb3h5IChlbXB0eSBiYXNlIFVSTCkgb3IgYSBsb2NhbCBiYWNrZW5kLlxuICAgICAgaWYgKGlzQnJvd3Nlck1vZGUgJiYgYXBpQmFzZVVybClcbiAgICAgICAgYXNzZXJ0TG9jYWwoJ1ZJVEVfQVBJX0JBU0VfVVJMIChicm93c2VyIG1vZGUpJywgYXBpQmFzZVVybClcbiAgICB9LFxuICAgIGNvbmZpZ3VyZVNlcnZlcihzZXJ2ZXIpIHtcbiAgICAgIGlmICghaXNCcm93c2VyTW9kZSB8fCBlbnYuREVWX0FQSV9QUk9YWV9UQVJHRVQpXG4gICAgICAgIHJldHVyblxuICAgICAgc2VydmVyLm1pZGRsZXdhcmVzLnVzZSgnL2FwaScsIChfcmVxLCByZXMpID0+IHtcbiAgICAgICAgcmVzLnN0YXR1c0NvZGUgPSA1MDJcbiAgICAgICAgcmVzLnNldEhlYWRlcignY29udGVudC10eXBlJywgJ2FwcGxpY2F0aW9uL2pzb24nKVxuICAgICAgICByZXMuZW5kKEpTT04uc3RyaW5naWZ5KHsgbWVzc2FnZTogJ05vIGJhY2tlbmQ6IHNldCBERVZfQVBJX1BST1hZX1RBUkdFVCBpbiAuZW52LmJyb3dzZXIubG9jYWwnIH0pKVxuICAgICAgfSlcbiAgICB9LFxuICB9XG59XG5cbmNvbnN0IExPT1BCQUNLX0hPU1QgPSAvXig/OmxvY2FsaG9zdHwxMjdcXC4wXFwuMFxcLjF8XFxbOjoxXFxdKSg/OjpcXGQrKT8kL2lcblxuZXhwb3J0IGZ1bmN0aW9uIGlzVHJ1dGh5KHZhbHVlPzogc3RyaW5nKTogYm9vbGVhbiB7XG4gIHJldHVybiB2YWx1ZSA9PT0gJzEnIHx8IHZhbHVlPy50b0xvd2VyQ2FzZSgpID09PSAndHJ1ZScgfHwgdmFsdWU/LnRvTG93ZXJDYXNlKCkgPT09ICd5ZXMnXG59XG5cbi8qKiBDaGVja3MgVGVsZWdyYW0gaW5pdERhdGEgKGZyb20gYEF1dGhvcml6YXRpb246IHRtYSA8aW5pdERhdGE+YCkgYWdhaW5zdCBhIGJvdCB0b2tlbi4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1ZhbGlkSW5pdERhdGEocmF3OiBzdHJpbmcsIGJvdFRva2VuOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgY29uc3QgcGFyYW1zID0gbmV3IFVSTFNlYXJjaFBhcmFtcyhyYXcpXG4gIGNvbnN0IGhhc2ggPSBwYXJhbXMuZ2V0KCdoYXNoJylcbiAgaWYgKCFoYXNoKVxuICAgIHJldHVybiBmYWxzZVxuICBwYXJhbXMuZGVsZXRlKCdoYXNoJylcbiAgY29uc3QgZGF0YUNoZWNrU3RyaW5nID0gQXJyYXkuZnJvbShwYXJhbXMua2V5cygpKS5zb3J0KCkubWFwKGsgPT4gYCR7a309JHtwYXJhbXMuZ2V0KGspfWApLmpvaW4oJ1xcbicpXG4gIGNvbnN0IHNlY3JldCA9IGNyZWF0ZUhtYWMoJ3NoYTI1NicsICdXZWJBcHBEYXRhJykudXBkYXRlKGJvdFRva2VuKS5kaWdlc3QoKVxuICBjb25zdCBleHBlY3RlZCA9IGNyZWF0ZUhtYWMoJ3NoYTI1NicsIHNlY3JldCkudXBkYXRlKGRhdGFDaGVja1N0cmluZykuZGlnZXN0KCdoZXgnKVxuICByZXR1cm4gZXhwZWN0ZWQubGVuZ3RoID09PSBoYXNoLmxlbmd0aCAmJiB0aW1pbmdTYWZlRXF1YWwoQnVmZmVyLmZyb20oZXhwZWN0ZWQpLCBCdWZmZXIuZnJvbShoYXNoKSlcbn1cblxuLyoqXG4gKiBEZXYtc2VydmVyIGFjY2VzcyBjb250cm9sIChWaXRlIDUgc2tpcHMgaXRzIG93biBIb3N0IGNoZWNrIHdoZW4gSFRUUFMgaXMgb24pLlxuICogLSBIb3N0IGFsbG93bGlzdDogbG9vcGJhY2sgYWx3YXlzOyB0dW5uZWwgc3VmZml4ZXMgaW4gdHVubmVsIG1vZGU7IGAubG9jYWxgIGFuZFxuICogICBwcml2YXRlIElQcyBpbiBjbGFzc2ljIG1vZGUgKExBTiBwaG9uZXMpLlxuICogLSBCbG9ja3MgYC9fX29wZW4taW4tZWRpdG9yYCAobGF1bmNoLWVkaXRvciBpc3N1ZXMgaW4gVml0ZSA1KS5cbiAqIC0gVHVubmVsIG1vZGU6IGAvYXBpYCByZXF1aXJlcyBpbml0RGF0YSBzaWduZWQgd2l0aCBERVZfQk9UX1RPS0VOLCBzbyBzdHJhbmdlcnNcbiAqICAgd2l0aCB0aGUgdHVubmVsIFVSTCBjYW5ub3QgY2FsbCB0aGUgbG9jYWwgYmFja2VuZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRldkFjY2Vzc0d1YXJkKGVudjogRGV2SW5pdERhdGFFbnYsIG9wdHM6IHsgaXNCcm93c2VyTW9kZTogYm9vbGVhbiwgaXNUdW5uZWw6IGJvb2xlYW4gfSk6IFBsdWdpbiB7XG4gIGNvbnN0IHR1bm5lbEhvc3QgPSAvXFwuKD86dHJ5Y2xvdWRmbGFyZVxcLmNvbXxuZ3Jvay1mcmVlXFwuYXBwKSQvaVxuICBjb25zdCBsYW5Ib3N0ID0gL14oPzpbXFx3LV0rXFwubG9jYWx8MTBcXC5cXGQrXFwuXFxkK1xcLlxcZCt8MTkyXFwuMTY4XFwuXFxkK1xcLlxcZCt8MTcyXFwuKD86MVs2LTldfDJcXGR8M1swMV0pXFwuXFxkK1xcLlxcZCspKD86OlxcZCspPyQvaVxuICByZXR1cm4ge1xuICAgIG5hbWU6ICdnYXNsZXNzOmRldi1hY2Nlc3MtZ3VhcmQnLFxuICAgIGFwcGx5OiAnc2VydmUnLFxuICAgIGNvbmZpZ3VyZVNlcnZlcihzZXJ2ZXIpIHtcbiAgICAgIHNlcnZlci5taWRkbGV3YXJlcy51c2UoKHJlcSwgcmVzLCBuZXh0KSA9PiB7XG4gICAgICAgIC8vIEhUVFAvMiAoVml0ZSBIVFRQUykgY2FycmllcyB0aGUgaG9zdCBpbiA6YXV0aG9yaXR5LCBub3QgSG9zdC5cbiAgICAgICAgY29uc3QgaG9zdCA9IFN0cmluZyhyZXEuaGVhZGVycy5ob3N0ID8/IHJlcS5oZWFkZXJzWyc6YXV0aG9yaXR5J10gPz8gJycpXG4gICAgICAgIGNvbnN0IGhvc3RuYW1lID0gaG9zdC5yZXBsYWNlKC86XFxkKyQvLCAnJylcbiAgICAgICAgY29uc3QgYWxsb3dlZCA9IExPT1BCQUNLX0hPU1QudGVzdChob3N0KVxuICAgICAgICAgIHx8IChvcHRzLmlzVHVubmVsICYmIHR1bm5lbEhvc3QudGVzdChob3N0bmFtZSkpXG4gICAgICAgICAgfHwgKCFvcHRzLmlzQnJvd3Nlck1vZGUgJiYgIW9wdHMuaXNUdW5uZWwgJiYgbGFuSG9zdC50ZXN0KGhvc3QpKVxuICAgICAgICBpZiAoIWFsbG93ZWQpIHtcbiAgICAgICAgICByZXMuc3RhdHVzQ29kZSA9IDQwM1xuICAgICAgICAgIHJlcy5lbmQoJ0hvc3Qgbm90IGFsbG93ZWQgYnkgZGV2IHNlcnZlciAoc2VlIGRvY3MvZGV2LXNldHVwLm1kKScpXG4gICAgICAgICAgcmV0dXJuXG4gICAgICAgIH1cbiAgICAgICAgaWYgKHJlcS51cmw/LnN0YXJ0c1dpdGgoJy9fX29wZW4taW4tZWRpdG9yJykpIHtcbiAgICAgICAgICByZXMuc3RhdHVzQ29kZSA9IDQwM1xuICAgICAgICAgIHJlcy5lbmQoJ0Rpc2FibGVkJylcbiAgICAgICAgICByZXR1cm5cbiAgICAgICAgfVxuICAgICAgICBpZiAob3B0cy5pc1R1bm5lbCAmJiByZXEudXJsPy5zdGFydHNXaXRoKCcvYXBpJykpIHtcbiAgICAgICAgICBjb25zdCBhdXRoID0gcmVxLmhlYWRlcnMuYXV0aG9yaXphdGlvbiA/PyAnJ1xuICAgICAgICAgIGNvbnN0IHJhdyA9IGF1dGguc3RhcnRzV2l0aCgndG1hICcpID8gYXV0aC5zbGljZSg0KSA6ICcnXG4gICAgICAgICAgaWYgKCFlbnYuREVWX0JPVF9UT0tFTiB8fCAhcmF3IHx8ICFpc1ZhbGlkSW5pdERhdGEocmF3LCBlbnYuREVWX0JPVF9UT0tFTikpIHtcbiAgICAgICAgICAgIHJlcy5zdGF0dXNDb2RlID0gNDAxXG4gICAgICAgICAgICByZXMuZW5kKCdUdW5uZWwgL2FwaSByZXF1aXJlcyBUZWxlZ3JhbSBpbml0RGF0YSBzaWduZWQgYnkgdGhlIGRldiBib3QnKVxuICAgICAgICAgICAgcmV0dXJuXG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIG5leHQoKVxuICAgICAgfSlcbiAgICB9LFxuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQ0EsT0FBTyxVQUFVO0FBQ2pCLFNBQVMsNkJBQTZCO0FBQ3RDLFNBQVMsd0JBQXdCO0FBQ2pDLE9BQU8sY0FBYztBQUNyQixPQUFPLFdBQVc7QUFDbEIsU0FBUyxrQkFBa0I7QUFFM0IsU0FBUyxjQUFjLGVBQWU7QUFDdEMsU0FBUywwQkFBMEI7QUFDbkMsT0FBTyxtQkFBbUI7OztBQ1cxQixTQUFTLGNBQWM7QUFDdkIsU0FBUyxZQUFZLHVCQUF1QjtBQWFyQyxTQUFTLGFBQWEsVUFBa0IsUUFBd0M7QUFDckYsUUFBTSxrQkFBa0IsT0FBTyxLQUFLLE1BQU0sRUFDdkMsS0FBSyxFQUNMLElBQUksU0FBTyxHQUFHLEdBQUcsSUFBSSxPQUFPLEdBQUcsQ0FBQyxFQUFFLEVBQ2xDLEtBQUssSUFBSTtBQUNaLFFBQU0sU0FBUyxXQUFXLFVBQVUsWUFBWSxFQUFFLE9BQU8sUUFBUSxFQUFFLE9BQU87QUFDMUUsUUFBTSxPQUFPLFdBQVcsVUFBVSxNQUFNLEVBQUUsT0FBTyxlQUFlLEVBQUUsT0FBTyxLQUFLO0FBQzlFLFNBQU8sSUFBSSxnQkFBZ0IsRUFBRSxHQUFHLFFBQVEsS0FBSyxDQUFDLEVBQUUsU0FBUztBQUMzRDtBQUVPLFNBQVMsWUFBWSxLQUFxQixlQUFnQztBQUMvRSxTQUFPO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixPQUFPO0FBQUEsSUFDUCxxQkFBcUI7QUFHbkIsVUFBSSxDQUFDLGlCQUFpQixDQUFDLElBQUksaUJBQWlCLFNBQVMsSUFBSSxVQUFVO0FBQ2pFLGVBQU8sQ0FBQztBQUVWLFlBQU0sT0FBTztBQUFBLFFBQ1gsSUFBSSxPQUFPLElBQUksa0JBQWtCLFFBQVE7QUFBQSxRQUN6QyxZQUFZLElBQUkscUJBQXFCO0FBQUEsUUFDckMsVUFBVSxJQUFJLG1CQUFtQjtBQUFBLFFBQ2pDLGVBQWUsSUFBSSxtQkFBbUI7QUFBQSxRQUN0QyxvQkFBb0I7QUFBQSxNQUN0QjtBQUNBLFlBQU0sU0FBaUM7QUFBQSxRQUNyQyxXQUFXLE9BQU8sS0FBSyxNQUFNLEtBQUssSUFBSSxJQUFJLEdBQUksQ0FBQztBQUFBLFFBQy9DLFVBQVUsT0FBTyxLQUFLLElBQUksQ0FBQztBQUFBLFFBQzNCLE1BQU0sS0FBSyxVQUFVLElBQUk7QUFBQSxNQUMzQjtBQUNBLFVBQUksSUFBSTtBQUNOLGVBQU8sY0FBYyxJQUFJO0FBRTNCLFlBQU0sV0FBVyxhQUFhLElBQUksZUFBZSxNQUFNO0FBQ3ZELGFBQU8sQ0FBQztBQUFBLFFBQ04sS0FBSztBQUFBLFFBQ0wsVUFBVTtBQUFBLFFBQ1YsVUFBVSxvQ0FBb0MsS0FBSyxVQUFVLFFBQVEsQ0FBQztBQUFBLE1BQ3hFLENBQUM7QUFBQSxJQUNIO0FBQUEsRUFDRjtBQUNGO0FBRUEsSUFBTSxhQUFhO0FBU25CLFNBQVMsWUFBWSxNQUFjLE9BQWU7QUFDaEQsTUFBSTtBQUNKLE1BQUk7QUFDRixXQUFPLElBQUksSUFBSSxLQUFLLEVBQUU7QUFBQSxFQUN4QixRQUNNO0FBQ0osVUFBTSxJQUFJLE1BQU0sR0FBRyxJQUFJLHlCQUF5QixLQUFLLDJCQUEyQjtBQUFBLEVBQ2xGO0FBQ0EsTUFBSSxDQUFDLFdBQVcsS0FBSyxJQUFJO0FBQ3ZCLFVBQU0sSUFBSSxNQUFNLEdBQUcsSUFBSSw2Q0FBNkMsSUFBSSwyQkFBMkI7QUFDdkc7QUFFTyxTQUFTLFlBQVksS0FBcUIsZUFBd0IsWUFBNkI7QUFDcEcsU0FBTztBQUFBLElBQ0wsTUFBTTtBQUFBLElBQ04sT0FBTztBQUFBLElBQ1AsaUJBQWlCO0FBQ2YsVUFBSSxJQUFJO0FBQ04sb0JBQVksd0JBQXdCLElBQUksb0JBQW9CO0FBRzlELFVBQUksaUJBQWlCO0FBQ25CLG9CQUFZLG9DQUFvQyxVQUFVO0FBQUEsSUFDOUQ7QUFBQSxJQUNBLGdCQUFnQixRQUFRO0FBQ3RCLFVBQUksQ0FBQyxpQkFBaUIsSUFBSTtBQUN4QjtBQUNGLGFBQU8sWUFBWSxJQUFJLFFBQVEsQ0FBQyxNQUFNLFFBQVE7QUFDNUMsWUFBSSxhQUFhO0FBQ2pCLFlBQUksVUFBVSxnQkFBZ0Isa0JBQWtCO0FBQ2hELFlBQUksSUFBSSxLQUFLLFVBQVUsRUFBRSxTQUFTLDZEQUE2RCxDQUFDLENBQUM7QUFBQSxNQUNuRyxDQUFDO0FBQUEsSUFDSDtBQUFBLEVBQ0Y7QUFDRjtBQUVBLElBQU0sZ0JBQWdCO0FBRWYsU0FBUyxTQUFTLE9BQXlCO0FBQ2hELFNBQU8sVUFBVSxPQUFPLE9BQU8sWUFBWSxNQUFNLFVBQVUsT0FBTyxZQUFZLE1BQU07QUFDdEY7QUFHTyxTQUFTLGdCQUFnQixLQUFhLFVBQTJCO0FBQ3RFLFFBQU0sU0FBUyxJQUFJLGdCQUFnQixHQUFHO0FBQ3RDLFFBQU0sT0FBTyxPQUFPLElBQUksTUFBTTtBQUM5QixNQUFJLENBQUM7QUFDSCxXQUFPO0FBQ1QsU0FBTyxPQUFPLE1BQU07QUFDcEIsUUFBTSxrQkFBa0IsTUFBTSxLQUFLLE9BQU8sS0FBSyxDQUFDLEVBQUUsS0FBSyxFQUFFLElBQUksT0FBSyxHQUFHLENBQUMsSUFBSSxPQUFPLElBQUksQ0FBQyxDQUFDLEVBQUUsRUFBRSxLQUFLLElBQUk7QUFDcEcsUUFBTSxTQUFTLFdBQVcsVUFBVSxZQUFZLEVBQUUsT0FBTyxRQUFRLEVBQUUsT0FBTztBQUMxRSxRQUFNLFdBQVcsV0FBVyxVQUFVLE1BQU0sRUFBRSxPQUFPLGVBQWUsRUFBRSxPQUFPLEtBQUs7QUFDbEYsU0FBTyxTQUFTLFdBQVcsS0FBSyxVQUFVLGdCQUFnQixPQUFPLEtBQUssUUFBUSxHQUFHLE9BQU8sS0FBSyxJQUFJLENBQUM7QUFDcEc7QUFVTyxTQUFTLGVBQWUsS0FBcUIsTUFBNkQ7QUFDL0csUUFBTSxhQUFhO0FBQ25CLFFBQU0sVUFBVTtBQUNoQixTQUFPO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixPQUFPO0FBQUEsSUFDUCxnQkFBZ0IsUUFBUTtBQUN0QixhQUFPLFlBQVksSUFBSSxDQUFDLEtBQUssS0FBSyxTQUFTO0FBRXpDLGNBQU0sT0FBTyxPQUFPLElBQUksUUFBUSxRQUFRLElBQUksUUFBUSxZQUFZLEtBQUssRUFBRTtBQUN2RSxjQUFNLFdBQVcsS0FBSyxRQUFRLFNBQVMsRUFBRTtBQUN6QyxjQUFNLFVBQVUsY0FBYyxLQUFLLElBQUksS0FDakMsS0FBSyxZQUFZLFdBQVcsS0FBSyxRQUFRLEtBQ3pDLENBQUMsS0FBSyxpQkFBaUIsQ0FBQyxLQUFLLFlBQVksUUFBUSxLQUFLLElBQUk7QUFDaEUsWUFBSSxDQUFDLFNBQVM7QUFDWixjQUFJLGFBQWE7QUFDakIsY0FBSSxJQUFJLHdEQUF3RDtBQUNoRTtBQUFBLFFBQ0Y7QUFDQSxZQUFJLElBQUksS0FBSyxXQUFXLG1CQUFtQixHQUFHO0FBQzVDLGNBQUksYUFBYTtBQUNqQixjQUFJLElBQUksVUFBVTtBQUNsQjtBQUFBLFFBQ0Y7QUFDQSxZQUFJLEtBQUssWUFBWSxJQUFJLEtBQUssV0FBVyxNQUFNLEdBQUc7QUFDaEQsZ0JBQU0sT0FBTyxJQUFJLFFBQVEsaUJBQWlCO0FBQzFDLGdCQUFNLE1BQU0sS0FBSyxXQUFXLE1BQU0sSUFBSSxLQUFLLE1BQU0sQ0FBQyxJQUFJO0FBQ3RELGNBQUksQ0FBQyxJQUFJLGlCQUFpQixDQUFDLE9BQU8sQ0FBQyxnQkFBZ0IsS0FBSyxJQUFJLGFBQWEsR0FBRztBQUMxRSxnQkFBSSxhQUFhO0FBQ2pCLGdCQUFJLElBQUksOERBQThEO0FBQ3RFO0FBQUEsVUFDRjtBQUFBLFFBQ0Y7QUFDQSxhQUFLO0FBQUEsTUFDUCxDQUFDO0FBQUEsSUFDSDtBQUFBLEVBQ0Y7QUFDRjs7O0FEN0xBLElBQU0sbUNBQW1DO0FBY3pDLElBQU8sc0JBQVEsYUFBYSxDQUFDLEVBQUUsS0FBSyxNQUFNO0FBQ3hDLFVBQVEsTUFBTSxFQUFFLEdBQUcsUUFBUSxLQUFLLEdBQUcsUUFBUSxNQUFNLFFBQVEsSUFBSSxDQUFDLEVBQUU7QUFFaEUsUUFBTSxTQUFTLFFBQVEsTUFBTSxRQUFRLElBQUksR0FBRyxNQUFNO0FBRWxELFFBQU0sV0FBVyxTQUFTLE9BQU8sVUFBVTtBQUczQyxRQUFNLGdCQUFnQixTQUFTO0FBRS9CLFNBQU87QUFBQSxJQUNMLE9BQU87QUFBQSxNQUNMLFdBQVc7QUFBQSxNQUNYLFFBQVE7QUFBQSxNQUNSLGVBQWU7QUFBQSxRQUNiLFFBQVE7QUFBQSxVQUNOLGNBQWMsQ0FBQyxPQUFPO0FBQ3BCLGdCQUFJLEdBQUcsU0FBUyxjQUFjLEdBQUc7QUFDL0IscUJBQU87QUFBQSxZQUNUO0FBQUEsVUFDRjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRUEsU0FBUztBQUFBO0FBQUE7QUFBQSxNQUdQLE1BQU07QUFBQTtBQUFBO0FBQUEsTUFHTixjQUFjO0FBQUE7QUFBQTtBQUFBLE1BR2QsU0FBUztBQUFBO0FBQUEsTUFHVCxlQUFlLFFBQVEsRUFBRSxlQUFlLFNBQVMsQ0FBQztBQUFBLE1BQ2xELFlBQVksUUFBUSxhQUFhO0FBQUEsTUFDakMsWUFBWSxRQUFRLGVBQWUsUUFBUSxJQUFJLGlCQUFpQjtBQUFBLE1BRWhFLHNCQUFzQjtBQUFBLE1BRXRCLGlCQUFpQjtBQUFBLFFBQ2YsV0FBVyxRQUFRLElBQUk7QUFBQSxRQUN2QixLQUFLO0FBQUEsUUFDTCxTQUFTO0FBQUEsTUFDWCxDQUFDO0FBQUEsTUFFRCxXQUFXO0FBQUEsUUFDVCxTQUFTO0FBQUEsUUFDVCxxQkFBcUI7QUFBQSxRQUNyQix1QkFBdUI7QUFBQSxRQUN2QixzQkFBc0I7QUFBQSxRQUN0QixvQkFBb0I7QUFBQSxRQUNwQixjQUFjO0FBQUEsUUFDZCxzQkFBc0I7QUFBQSxRQUN0QiwwQkFBMEI7QUFBQSxNQUM1QixDQUFDO0FBQUEsTUFFRCxtQkFBbUI7QUFBQSxRQUNqQixNQUFNO0FBQUEsUUFFTixTQUFTO0FBQUEsUUFDVCxTQUFTO0FBQUEsUUFFVCxlQUFlO0FBQUEsUUFFZixVQUFVO0FBQUEsUUFFVixZQUFZO0FBQUEsUUFFWixLQUFLO0FBQUEsVUFDSCxXQUFXO0FBQUEsVUFDWCxTQUFTO0FBQUEsWUFDUDtBQUFBLGNBQ0UsTUFBTTtBQUFBLGNBQ04sUUFBUTtBQUFBLGdCQUNOLFdBQVc7QUFBQSxrQkFDVCxzQkFBc0I7QUFBQSxrQkFDdEIsZUFBZTtBQUFBLGdCQUNqQjtBQUFBLGNBQ0Y7QUFBQSxZQUNGO0FBQUEsWUFDQTtBQUFBLFlBQ0E7QUFBQSxjQUNFLE1BQU07QUFBQSxjQUNOLFFBQVE7QUFBQSxnQkFDTixZQUFZLENBQUMsRUFBRSxPQUFPLDZCQUE2QixDQUFDO0FBQUEsY0FDdEQ7QUFBQSxZQUNGO0FBQUEsVUFDRjtBQUFBLFFBQ0Y7QUFBQSxRQUVBLEtBQUs7QUFBQSxVQUNILFNBQVM7QUFBQTtBQUFBLFFBQ1g7QUFBQSxRQUVBLE1BQU07QUFBQSxVQUNKLFNBQVM7QUFBQTtBQUFBLFFBQ1g7QUFBQSxRQUVBLE1BQU07QUFBQSxVQUNKLFNBQVM7QUFBQTtBQUFBLFFBQ1g7QUFBQSxRQUVBLEtBQUssQ0FBQztBQUFBLFFBRU4sTUFBTTtBQUFBLFVBQ0osVUFBVTtBQUFBO0FBQUEsUUFDWjtBQUFBLFFBRUEsTUFBTTtBQUFBLFVBQ0osVUFBVTtBQUFBO0FBQUEsUUFDWjtBQUFBLFFBRUEsT0FBTztBQUFBLFFBQ1AsZUFBZTtBQUFBLE1BQ2pCLENBQUM7QUFBQSxJQUNIO0FBQUEsSUFFQSxTQUFTO0FBQUEsTUFDUCxPQUFPO0FBQUEsUUFDTCxLQUFLLEtBQUssUUFBUSxrQ0FBVyxPQUFPO0FBQUEsUUFDcEMsVUFBVTtBQUFBLE1BQ1o7QUFBQSxJQUNGO0FBQUEsSUFFQSxXQUFXO0FBQUE7QUFBQSxJQUdYLFNBQVMsRUFBRSxPQUFPLE9BQVU7QUFBQSxJQUU1QixRQUFRO0FBQUEsTUFDTixNQUFNLGdCQUFnQixjQUFjO0FBQUE7QUFBQSxNQUVwQyxjQUFjLFdBQVcsQ0FBQyxzQkFBc0IsaUJBQWlCLElBQUksZ0JBQWdCLFNBQVksQ0FBQyxRQUFRO0FBQUEsTUFDMUcsSUFBSTtBQUFBO0FBQUEsUUFFRixNQUFNLENBQUMsUUFBUSxVQUFVLGVBQWUsY0FBYyxlQUFlO0FBQUEsTUFDdkU7QUFBQSxNQUNBLE1BQU07QUFBQSxNQUNOLFlBQVk7QUFBQSxNQUNaLEtBQUssV0FBVyxFQUFFLFlBQVksSUFBSSxJQUFJO0FBQUE7QUFBQTtBQUFBLE1BR3RDLE9BQU8sT0FBTyx1QkFDVixFQUFFLFFBQVEsRUFBRSxRQUFRLE9BQU8sc0JBQXNCLGNBQWMsS0FBSyxFQUFFLElBQ3RFO0FBQUEsSUFDTjtBQUFBLEVBQ0Y7QUFDRixDQUFDOyIsCiAgIm5hbWVzIjogW10KfQo=
