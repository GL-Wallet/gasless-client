import { useSearch } from 'wouter'
import { ConnectWallet } from '@/features/wallet-connect'
import { isExternalKind } from '@/kernel/signer'

export function ConnectWalletPage() {
  const params = new URLSearchParams(useSearch())
  const wallet = params.get('wallet') ?? undefined
  const reconnect = params.get('reconnect') ?? undefined
  return (
    <ConnectWallet
      entry={params.get('entry') ?? (wallet ? 'deeplink' : 'direct')}
      autoKind={isExternalKind(wallet) ? wallet : undefined}
      reconnectKind={isExternalKind(reconnect) ? reconnect : undefined}
      reconnectAddress={isExternalKind(reconnect) ? params.get('address') ?? undefined : undefined}
    />
  )
}
