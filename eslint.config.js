import antfu from '@antfu/eslint-config'

export default antfu({
  react: true,
  // Generated artifacts and non-shipped tooling: judge score dumps, agent skill notes,
  // marketing/docs .mjs pipelines (top-level await/console by design) and loose scripts.
  ignores: [
    'docs/**',
    '.claude/**',
    'dist/**',
    'node_modules/**',
    'scripts/**',
    'playwright*',
  ],
})
