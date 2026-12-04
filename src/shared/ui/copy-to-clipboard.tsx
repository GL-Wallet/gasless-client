import { cn } from '@/shared/lib/utils'
import { CheckCheck, Copy } from 'lucide-react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { useCopyToClipboard } from '../hooks/useCopyToClipboard'

interface Props {
  value: string
  size?: number
  className?: string
}

/** Copy icon button. A real <button> with a label, success shown in the success colour. */
export function CopyToClipboard({ value, size = 5, className }: Props) {
  const { copy, isCopied } = useCopyToClipboard()
  const { t } = useTranslation()

  const handleCopy = useCallback(() => {
    copy(value)
  }, [copy, value])

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={t('shared.copyToClipbard')}
      className={cn('-m-1.5 inline-flex shrink-0 items-center justify-center rounded-full p-1.5 text-ds-link transition-opacity active:opacity-60', className)}
    >
      {isCopied
        ? <CheckCheck className={`size-${size} text-ds-success`} />
        : <Copy className={`size-${size}`} />}
    </button>
  )
}
