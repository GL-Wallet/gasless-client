import type { ResultStep } from '@/shared/ui/result-hero'
import { useTranslation } from 'react-i18next'

/** Signed -> sent to the network -> confirmed (Walt-light status list). */
export function useSendSteps(stage: 'signing' | 'pending' | 'confirmed' | 'unknown' | 'failed'): ResultStep[] {
  const { t } = useTranslation()
  return [
    { label: t('send.timeline.signed', 'Signed with your passcode'), state: 'done' },
    {
      label: t('send.timeline.broadcast', 'Sent to the TRON network'),
      state: stage === 'signing' ? 'current' : stage === 'failed' ? 'error' : stage === 'unknown' ? 'pending' : 'done',
      note: stage === 'unknown'
        ? t('send.timeline.unknown', 'We could not confirm this step')
        : stage === 'failed'
          ? t('send.timeline.refused', 'Refused before sending, so nothing went out')
          : undefined,
    },
    {
      label: t('send.timeline.confirmed', 'Confirmed on TRON'),
      state: stage === 'confirmed' ? 'done' : stage === 'pending' ? 'current' : 'pending',
      // The note keeps its line in both states, so nothing below moves on "Sent".
      note: stage === 'pending'
        ? t('send.timeline.waiting', 'Usually within a minute')
        : stage === 'confirmed' ? t('send.timeline.final', 'Final, it can’t be reversed') : undefined,
    },
  ]
}
