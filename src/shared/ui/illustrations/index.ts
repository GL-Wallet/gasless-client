/**
 * Gasless illustrations (spec 011, docs/design/ASSETS.md). Stable names: screens
 * import from here, and the art behind a name can change without touching them.
 *
 * Code-drawn (our own art, ~1-3 KB each, theme-aware, no runtime):
 *   WelcomeCoins, Mascot, VaultShield, BiometryScan, HomeScreenMockup, GaslessMark, StateArt
 * Lottie (lazy: lottie-web light + JSON on first render):
 *   Sticker
 */
export { BiometryScan } from './BiometryScan'
export { GaslessMark } from './GaslessMark'
export { HomeScreenMockup } from './HomeScreenMockup'
export { Mascot, type MascotMood } from './Mascot'
export { StateArt, type StateScene } from './StateArt'
export { Sticker, type StickerName } from './Sticker'
export { VaultShield } from './VaultShield'
export { WelcomeCoins } from './WelcomeCoins'
