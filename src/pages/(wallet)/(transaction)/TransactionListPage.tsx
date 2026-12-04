import { ROUTES } from '@/shared/constants/routes'
import { AssetDetail, parseToken } from '@/widgets/wallet-home'
import { useEffect } from 'react'
import { navigate } from 'wouter/use-browser-location'

/**
 * /transactions/:token: the asset detail screen with the token's full history
 * (spec 005). Unknown tokens go back to Home instead of showing another asset.
 */
export function TransactionListPage({ token }: { token: string }) {
  const known = parseToken(token)

  useEffect(() => {
    if (!known)
      navigate(ROUTES.HOME, { replace: true })
  }, [known])

  return known ? <AssetDetail token={known} /> : null
}
