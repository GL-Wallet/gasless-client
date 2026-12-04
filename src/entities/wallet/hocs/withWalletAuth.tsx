import type { AuthParams } from '@/kernel/auth'
import type { ComponentType } from 'react'
import { withAuth } from '@/kernel/auth'
import { useWalletStore } from '../model/store'
import { isMnemonicWallet } from '../model/types'

/**
 * The passcode protects the encrypted mnemonics. A user whose wallets are all
 * connected (external) wallets has nothing to unlock, so no passcode is asked;
 * as soon as one mnemonic wallet exists, the startup passcode works as before.
 */
export function withWalletAuth<P extends object>(Component: ComponentType<P>, authParams?: AuthParams) {
  const Protected = withAuth(Component, authParams)
  return (props: P) => {
    const hasMnemonic = useWalletStore(store => store.addresses.some(isMnemonicWallet))
    return hasMnemonic ? <Protected {...props} /> : <Component {...props} />
  }
}
