import antfu from '@antfu/eslint-config'

/** The one package every SDK call must reach through the facade, never directly. */
const SDK_PACKAGES = ['@tma.js/sdk-react', '@tma.js/sdk']

const viaFacade = {
  'no-restricted-imports': ['error', {
    paths: SDK_PACKAGES.map(name => ({
      name,
      message: 'Import from @/shared/lib/telegram instead: all SDK access goes through one facade (openspec/specs/native-sdk).',
    })),
  }],
}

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
}, {
  files: ['src/**/*.{ts,tsx}'],
  rules: viaFacade,
}, {
  // The facade itself, and the dev launch-data mock the requirement allows: last,
  // so it wins over the general rule above.
  files: ['src/shared/lib/telegram/**', 'src/dev/telegram-env.ts'],
  rules: { 'no-restricted-imports': 'off' },
})
