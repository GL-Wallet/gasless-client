import { AssetDetail } from '@/widgets/wallet-home'

/** /transactions/:token is the asset detail screen (TGUI reference, spec 005). */
export function TransactionListPage({ token }: { token: string }) {
  return <AssetDetail token={token} />
}
