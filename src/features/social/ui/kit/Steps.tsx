import { Timeline } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * Progress of an on-chain action as a TGUI Timeline (spec 016). Done steps are
 * filled, the current step is a pulsing ring with "In progress", later steps
 * are hollow and muted, so a pending step never looks finished.
 * `current` is the 0-based index of the running step; `done` marks all steps done.
 */
export function Steps({ steps, current, done = false }: { steps: string[], current: number, done?: boolean }) {
  const { t } = useTranslation()
  const now = done ? steps.length : current
  return (
    <Timeline active={now} aria-live="polite" className="social-steps !px-4 !py-3">
      {steps.map((label, i) => {
        const state = i < now ? 'done' : i === now ? 'current' : 'pending'
        return (
          <Timeline.Item key={label} header={label} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
            {state === 'current' ? t('social.common.inProgress', 'In progress') : undefined}
          </Timeline.Item>
        )
      })}
    </Timeline>
  )
}
