import antfu from '@antfu/eslint-config'

export default antfu({
  react: true,
  ignores: [
    // Lottie animation data: generated JSON, not source.
    'src/shared/ui/illustrations/stickers/**',
    // Vendored Fluid Functionalism (spec 011): kept byte-close to upstream for updates.
    'src/shared/fluid/**',
  ],
})
