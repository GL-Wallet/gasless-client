import { beforeAll } from 'vitest'
import { loadTron } from '@/kernel/tron/lazy'

/**
 * Unit tests exercise the real Tron kernel (address checksums, transaction
 * builders, the mnemonic signer). The app loads it on demand (`kernel/tron/lazy`)
 * so the unlock screen never pays for TronWeb; a test has no idle prefetch to
 * wait for, so it loads it once up front.
 */
beforeAll(async () => {
  await loadTron()
})
