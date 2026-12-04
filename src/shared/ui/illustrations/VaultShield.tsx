import { Sticker } from './Sticker'
import { STICKER_FOR } from './sticker-registry'

interface VaultShieldProps {
  size?: number
  className?: string
}

/**
 * Passcode intro art. Kept as a stable name for screens; it renders the
 * `locked` sticker (Fluent Emoji 3D, MIT), Walt-style. Decorative.
 */
export function VaultShield({ size = 120, className }: VaultShieldProps) {
  return <Sticker name={STICKER_FOR.passcodeIntro} size={size} className={className} />
}
