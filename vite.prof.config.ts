/* Local profiling only: the perf build without the obfuscator, so a CPU profile keeps
 * real function names. Never committed, never deployed. */
import type { UserConfigFn } from 'vite'
import { defineConfig } from 'vite'
import baseFn from './vite.config'

const base = baseFn as unknown as UserConfigFn

export default defineConfig((env) => {
  const cfg = base(env) as any
  cfg.build.outDir = '../miniapp-prof'
  cfg.plugins = cfg.plugins.filter((p: any) => !(Array.isArray(p) ? false : p?.name === 'obfuscator'))
  cfg.build.minify = true
  return cfg
})
