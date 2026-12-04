import { getPlatform } from '@/shared/lib/telegram/launch'

export function isDesktop() {
  if (['macos', 'tdesktop', 'weba', 'web', 'webk'].includes(getPlatform())) {
    return true
  }

  return false
}
