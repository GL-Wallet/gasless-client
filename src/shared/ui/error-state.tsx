import type { AppErrorInfo } from '@/shared/lib/api-error'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { AlertCircle, CheckCheck, Copy } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useCopyToClipboard } from '../hooks/useCopyToClipboard'

interface ErrorStateProps {
  /** What happened, in user words. Required. */
  title: string
  /** Why / what to do next. Falls back to a generic hint by error kind. */
  description?: string
  error?: AppErrorInfo
  /** Retry or other recovery actions. */
  actions?: ReactNode
  className?: string
}

/**
 * Standard error block: what happened, what to do, and an id for support.
 * Text wraps (never truncated) and the id is selectable and copyable.
 * See docs/specs/002-sprint1-trust-and-first-success.md.
 */
export function ErrorState({ title, description, error, actions, className }: ErrorStateProps) {
  const { t } = useTranslation()
  const hint = description
    ?? (error?.outcomeUnknown ? t('shared.error.outcomeUnknown') : t('shared.error.tryAgain'))
  const supportUrl = import.meta.env.VITE_SUPPORT_URL as string | undefined
  const { copy, isCopied } = useCopyToClipboard()

  return (
    <div role="alert" className={cn('rounded-lg border border-destructive/60 bg-destructive/10 p-4 space-y-2', className)}>
      <div className="flex items-start gap-2">
        <AlertCircle className="size-5 shrink-0 text-red-400 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="font-semibold text-red-300 break-words">{title}</p>
          <p className="text-sm text-foreground/80 break-words whitespace-pre-wrap">{hint}</p>
          {error?.serverMessage && (
            <p className="text-xs text-muted-foreground break-words">{error.serverMessage}</p>
          )}
        </div>
      </div>
      {error && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="select-all font-mono break-all">
            {t('shared.error.id')}
            {': '}
            {error.code}
            {' · '}
            {error.operationId}
          </span>
          <button
            type="button"
            aria-label={t('shared.copyToClipbard')}
            className="p-1 rounded hover:bg-foreground/10"
            onClick={() => copy(`${error.code} ${error.operationId}`)}
          >
            {isCopied ? <CheckCheck className="size-4" /> : <Copy className="size-4" />}
          </button>
        </div>
      )}
      {(actions || supportUrl) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {actions}
          {supportUrl && (
            <a href={supportUrl} target="_blank" rel="noreferrer" className="text-sm underline text-foreground/80">
              {t('shared.error.contactSupport')}
            </a>
          )}
        </div>
      )}
    </div>
  )
}
