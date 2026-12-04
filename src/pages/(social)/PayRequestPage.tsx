import { PayRequestCheckout } from '@/features/social/ui/PayRequestCheckout'
import { useParams } from 'wouter'

export function PayRequestPage() {
  const { id } = useParams<{ id: string }>()
  return <PayRequestCheckout id={id} />
}
