import antfu from '@antfu/eslint-config'

export default antfu({
  react: true,
  // Generated artifacts: judge score dumps and agent skill notes.
  ignores: ['docs/design/scores/**', '.claude/**', 'scripts/check-kit.mjs', 'scripts/kit-audit.mjs'],
})
