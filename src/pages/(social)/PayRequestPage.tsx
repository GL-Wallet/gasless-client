import { useParams } from 'wouter'
import { PayRequestCheckout } from '@/features/social/ui/PayRequestCheckout'

export function PayRequestPage() {
  const { id } = useParams<{ id: string }>()
  return <PayRequestCheckout id={id} />
}
