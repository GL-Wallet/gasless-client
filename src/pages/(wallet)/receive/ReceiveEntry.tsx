import { useSearch } from 'wouter'
import { ReceiveMethodsPage } from './ReceiveMethodsPage'
import { ReceivePage } from './ReceivePage'

/** /receive: the method hub, or (with `?method=`) the address page for that way in. */
export function ReceiveEntry() {
  const method = new URLSearchParams(useSearch()).get('method')
  return method ? <ReceivePage /> : <ReceiveMethodsPage />
}
