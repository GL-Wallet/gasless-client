/**
 * One avatar language for every place a person appears (forensic #6: the Send tray
 * showed gradient blobs while the Recipient step showed letter circles for the same
 * contact). Two soft colour blobs + one linear base, all seeded from the address, so
 * an address always looks the same everywhere; a saved name adds its initials.
 */

/** Four numbers from the address (FNV-1a), so every address gets its own look. */
function seed(address: string) {
  let h = 0x811C9DC5
  for (const ch of address) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  // murmur3 finaliser: nearby addresses land far apart on the hue wheel.
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  let g = 0
  for (const ch of address.slice(1).split('').reverse().join('')) g = (g * 33 + ch.charCodeAt(0)) >>> 0
  return [h % 360, (h >>> 9) % 100, (h >>> 17) % 100, g % 360] as const
}

/** A smooth per-address "blockie blur" (Walt's round avatars, not a pixel identicon). */
export function avatarGradient(address: string) {
  const [h, a, b, c] = seed(address)
  const h2 = (h + 18 + (a % 24)) % 360
  // The accent hue is independent of the base, so two similar bases still differ.
  const accent = (c + (Math.abs(c - h) < 60 ? 120 : 0)) % 360
  return [
    `radial-gradient(60% 60% at ${18 + (a % 45)}% ${14 + (b % 35)}%, hsl(${h} 90% 74% / .95) 0%, transparent 70%)`,
    `radial-gradient(70% 70% at ${88 - (b % 35)}% ${86 - (a % 30)}%, hsl(${accent} 85% 58% / .9) 0%, transparent 70%)`,
    `linear-gradient(${(b * 3.6) | 0}deg, hsl(${h} 70% 50%), hsl(${h2} 75% 32%))`,
  ].join(', ')
}

/** "Dinner with Anna" -> "DA"; one word -> its first two letters. */
export function avatarInitials(label: string) {
  const words = label.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}
