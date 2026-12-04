import type { ReactNode } from 'react'
import { Snackbar } from '@telegram-apps/telegram-ui'
import { CircleCheck, CircleX, Info } from 'lucide-react'
import { useCallback, useState } from 'react'

type Tone = 'success' | 'error' | 'info'

const ICON: Record<Tone, ReactNode> = {
  success: <CircleCheck className="size-6 text-ds-success" aria-hidden />,
  error: <CircleX className="size-6 text-ds-danger" aria-hidden />,
  info: <Info className="size-6 text-ds-link" aria-hidden />,
}

/**
 * TGUI Snackbar for short confirmations in social screens ("Link copied",
 * "Reclaimed"). Render `snack` once in the screen; call `show` from handlers.
 * A new message replaces the one on screen.
 */
export function useSnack() {
  const [msg, setMsg] = useState<{ id: number, text: ReactNode, description?: ReactNode, tone: Tone } | null>(null)
  const show = useCallback((text: ReactNode, opts?: { tone?: Tone, description?: ReactNode }) => {
    setMsg({ id: Date.now(), text, description: opts?.description, tone: opts?.tone ?? 'success' })
  }, [])
  const snack = msg && (
    <Snackbar
      key={msg.id}
      role="status"
      aria-live="polite"
      before={ICON[msg.tone]}
      description={msg.description}
      duration={msg.tone === 'error' ? 5000 : 2500}
      onClose={() => setMsg(cur => (cur?.id === msg.id ? null : cur))}
      className="z-[60]"
    >
      {msg.text}
    </Snackbar>
  )
  return { snack, show }
}
