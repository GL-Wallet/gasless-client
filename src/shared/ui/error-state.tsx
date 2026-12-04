import type { AppErrorInfo } from '@/shared/lib/api-error'
import type { ReactNode } from 'react'
import { describeError } from '@/shared/lib/error-copy'
import { cn } from '@/shared/lib/utils'
import { AlertCircle, CheckCheck, Copy, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useCopyToClipboard } from '../hooks/useCopyToClipboard'

interface ErrorStateProps {
  /** What happened, in user words. Required. */
  title: string
  /** Why / what to do next. Falls back to a generic hint by error kind. */
  description?: string
  error?: AppErrorInfo
  /**
   * Recovery actions (Retry, Check history). Buttons and links in here get a
   * 44 px minimum height, whatever their size prop.
   */
  actions?: ReactNode
  /**
   * danger (default): it failed. warning: the outcome is unknown, it may
   * already have happened ("may already be sent" template).
   */
  tone?: 'danger' | 'warning'
  /** Extra details under the text, e.g. the transaction hash. */
  children?: ReactNode
  /** Error id shown for support when there is no AppErrorInfo. */
  errorId?: string
  className?: string
}

const TONES = {
  danger: { box: 'bg-ds-danger-bg', text: 'text-ds-danger', Icon: AlertCircle, role: 'alert' },
  warning: { box: 'bg-ds-warning-bg', text: 'text-ds-warning', Icon: TriangleAlert, role: 'status' },
} as const

/**
 * Standard error block: what happened, what to do, and an id for support.
 * Text wraps (never truncated) and the id is selectable and copyable.
 * See docs/specs/002-sprint1-trust-and-first-success.md and the gasless-ui skill.
 */
export function ErrorState({ title, description, error, actions, tone = 'danger', children, errorId, className }: ErrorStateProps) {
  const { t } = useTranslation()
  // A backend code has its own message (spec 009 §4); the English server text is then noise.
  const errorCopy = describeError(error, t)
  const hint = description ?? errorCopy?.message
    ?? (error?.outcomeUnknown ? t('shared.error.outcomeUnknown') : t('shared.error.tryAgain'))
  const supportUrl = import.meta.env.VITE_SUPPORT_URL as string | undefined
  const { copy, isCopied } = useCopyToClipboard()
  const id = error ? `${error.code} ${error.operationId}` : errorId
  const look = TONES[tone]

  return (
    <div role={look.role} className={cn('rounded-xl px-4 py-3 space-y-2', look.box, className)}>
      <div className="flex items-start gap-2">
        <look.Icon className={cn('size-5 shrink-0 mt-0.5', look.text)} aria-hidden />
        <div className="space-y-1 min-w-0">
          <p className={cn('font-semibold break-words', look.text)}>{title}</p>
          <p className="text-sm text-ds-text break-words whitespace-pre-wrap">{hint}</p>
          {error?.serverMessage && !errorCopy?.known && (
            <p className="text-xs text-ds-text-secondary break-words">{error.serverMessage}</p>
          )}
        </div>
      </div>
      {children}
      {id && (
        <div className="flex items-center gap-1 text-xs text-ds-text-secondary">
          <span className="select-all font-mono break-all">
            {t('shared.error.id')}
            {': '}
            {/* The operation id never breaks at its hyphens ("op-" / "7Q2K"). */}
            {error
              ? (
                  <>
                    {`${error.code} `}
                    <span className="whitespace-nowrap">{`· ${error.operationId}`}</span>
                  </>
                )
              : id}
          </span>
          <button
            type="button"
            aria-label={t('shared.copyToClipbard')}
            className="-my-3 flex size-11 shrink-0 items-center justify-center rounded-full active:bg-ds-fill"
            onClick={() => copy(id)}
          >
            {isCopied ? <CheckCheck className="size-4" /> : <Copy className="size-4" />}
          </button>
        </div>
      )}
      {(actions || supportUrl) && (
        <div className="flex flex-wrap items-center gap-2 pt-1 [&_a]:min-h-11 [&_button]:min-h-11">
          {actions}
          {supportUrl && (
            <a href={supportUrl} target="_blank" rel="noreferrer" className="inline-flex items-center text-sm underline text-ds-text">
              {t('shared.error.contactSupport')}
            </a>
          )}
        </div>
      )}
    </div>
  )
}
