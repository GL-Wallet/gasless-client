import type { KeyboardEvent } from 'react'
import type { PropsWithClassname } from '@/shared/types/react'
import { Caption, Cell, Chip, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { CircleCheck, ClipboardPaste, KeyRound, Lock, ScanLine, ShieldCheck } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { EASE_IOS } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { FieldCircle, FieldPill, TextArea } from '@/shared/ui/form'
import { StepActions } from '@/shared/ui/step-actions'
import { SettingsIcon } from '@/shared/ui/walt'

import { closestSeedWords, isSeedWord, isValidSeedPhrase, normalizeSeedText, suggestSeedWords } from '../helpers/seedWords'
import { useWalletImportForm } from '../model/useWalletImportForm'

const PHRASE_LENGTH = 12

/**
 * Recovery phrase entry (spec 012). Job: "get my existing wallet in here
 * without a typo costing me the import".
 *
 * - Paste (numbered notes are cleaned up), scan a QR, or type with word
 *   suggestions from the BIP-39 list above the keyboard.
 * - Validation timing: a word is checked once it is finished (a space after
 *   it), all words on blur, paste or submit; never the word being typed.
 * - The import itself (`useWalletImportForm`, `useImportWallet`) is unchanged;
 *   the checksum is checked here first so a bad phrase gets a clear message.
 */
export function WalletImportForm(props: PropsWithClassname<{
  /** The field gained or lost focus (the page collapses its header while typing). */
  onFocusChange?: (focused: boolean) => void
}>) {
  const { isLoading, form, onSubmit, handleOpenQRScanner } = useWalletImportForm()
  const { t } = useTranslation()
  const statusId = useId()
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  const value = form.watch('seedPhrase') ?? ''
  const [touched, setTouched] = useState(false)
  const [focused, setFocused] = useState(false)
  const [checksumError, setChecksumError] = useState(false)

  const words = value.trim() ? value.trim().split(' ') : []
  const typingWord = /\s$/.test(value) || !value ? '' : (words.at(-1) ?? '')
  const finished = touched || !typingWord ? words : words.slice(0, -1)
  const unknownAt = finished.findIndex(w => !isSeedWord(w))
  const count = words.length
  // While typing: words that start with the current word. On an unknown
  // finished word: close matches to swap it for (same first letters).
  const fixing = !(focused && typingWord) && unknownAt >= 0
  // A QuickType-like row of up to four words.
  const suggestions = focused && typingWord
    ? suggestSeedWords(typingWord, 4)
    : fixing
      ? closestSeedWords(finished[unknownAt], 4)
      : []
  const serverError = form.formState.errors.seedPhrase?.message
  const canSubmit = count === PHRASE_LENGTH && words.every(isSeedWord)
  // All 12 words and a valid checksum (true even while the last word still
  // has the caret: a complete, valid phrase can say so at once). The checksum
  // comes from the wallet kernel, which loads on demand, so it is async — never
  // read it during render.
  const [checked, setChecked] = useState<{ phrase: string, ok: boolean } | null>(null)
  const phrase = words.join(' ')
  // A verdict only counts for the phrase it was computed for: editing a word drops it
  // without a setState in the effect body.
  const looksValid = canSubmit && checked?.phrase === phrase && checked.ok
  useEffect(() => {
    if (!canSubmit)
      return
    let alive = true
    void isValidSeedPhrase(phrase).then((ok) => {
      if (alive)
        setChecked({ phrase, ok })
    })
    return () => {
      alive = false
    }
  }, [canSubmit, phrase])
  // The success haptic waits for the last word to be finished (a valid prefix
  // like "act" on the way to "action" must not buzz).
  const settledValid = looksValid && !(focused && typingWord)
  useEffect(() => {
    if (settledValid)
      hapticNotify('success')
  }, [settledValid])

  const setText = (text: string) => {
    form.setValue('seedPhrase', normalizeSeedText(text))
    form.clearErrors('seedPhrase')
    setChecksumError(false)
  }

  // A scanned QR sets the raw text: clean it up like typed or pasted text.
  useEffect(() => {
    const clean = normalizeSeedText(value)
    if (clean !== value)
      form.setValue('seedPhrase', clean)
  }, [value, form])

  const submit = async () => {
    if (isLoading)
      return
    setTouched(true)
    if (!canSubmit) {
      hapticNotify('error')
      fieldRef.current?.focus()
      return
    }
    const phrase = words.join(' ')
    if (!await isValidSeedPhrase(phrase)) {
      hapticNotify('error')
      setChecksumError(true)
      return
    }
    form.setValue('seedPhrase', phrase)
    void onSubmit()
  }

  const pickSuggestion = (word: string) => {
    hapticSelection()
    if (fixing) {
      const next = [...words]
      next[unknownAt] = word
      setText(`${next.join(' ')}${/\s$/.test(value) ? ' ' : ''}`)
      return
    }
    const head = value.slice(0, value.length - typingWord.length)
    setText(`${head}${word}${count < PHRASE_LENGTH ? ' ' : ''}`)
    fieldRef.current?.focus()
  }

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim())
        return
      setText(text.trim())
      setTouched(true)
      hapticSelection()
    }
    catch {
      toast(t('onboarding.import.pasteFailed', 'Couldn’t read the clipboard. Press and hold the field, then tap Paste.'))
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (canSubmit)
        submit()
    }
  }

  // One message at a time, most useful first. Never about the word being typed.
  let status: { text: string, error: boolean, ok?: boolean }
  if (unknownAt >= 0) {
    status = {
      error: true,
      text: t('onboarding.import.unknownWord', { defaultValue: 'Word #{{number}} “{{word}}” isn’t a recovery phrase word. Check the spelling.', number: unknownAt + 1, word: finished[unknownAt] }),
    }
  }
  else if (touched && count > PHRASE_LENGTH) {
    status = { error: true, text: t('onboarding.import.tooMany', { defaultValue: 'Use exactly 12 words. This has {{count}}.', count }) }
  }
  else if (touched && count > 0 && count < PHRASE_LENGTH && !focused) {
    status = { error: true, text: t('onboarding.import.tooFew', { defaultValue: 'Use exactly 12 words. This has {{count}}.', count }) }
  }
  // A bad checksum is reported once the last word is finished (a trailing
  // space, focus gone, or a paste), never while it is still being typed.
  else if (checksumError || (canSubmit && !looksValid && !(focused && typingWord))) {
    status = { error: true, text: t('onboarding.import.checksum', 'These 12 words don’t make a valid phrase. Check the spelling and the order.') }
  }
  else if (serverError) {
    status = { error: true, text: serverError }
  }
  else if (looksValid) {
    status = { error: false, ok: true, text: t('onboarding.import.ready', 'Phrase looks valid.') }
  }
  else {
    status = { error: false, text: t('onboarding.import.hint2', 'Type it only here. Never share it.') }
  }

  const buttonLabel = t('onboarding.import.button', 'Import wallet')
  // The flow's one primary: the in-page capsule (StepActions), like every
  // other setup step; Return on the keyboard submits too.
  useMainButton(null)

  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className={cn('flex grow flex-col gap-3', props.className)}
    >
      <TextArea
        id={`${statusId}-field`}
        ref={fieldRef}
        aria-label={t('wallet.setup.import.fieldLabel')}
        value={value}
        rows={6}
        onChange={e => setText(e.target.value)}
        onPaste={() => setTouched(true)}
        onFocus={() => {
          setFocused(true)
          props.onFocusChange?.(true)
        }}
        onBlur={() => {
          setFocused(false)
          props.onFocusChange?.(false)
          if (value.trim())
            setTouched(true)
        }}
        onKeyDown={onKeyDown}
        placeholder={t('onboarding.import.placeholder', 'Enter or paste 12 words')}
        error={status.error}
        aria-describedby={statusId}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        {...{ enterKeyHint: 'done' }}
        data-1p-ignore
        data-lpignore="true"
        // Counter, Paste and Scan on one 36 pt line inside the field.
        footer={(
          <Subheadline level="2" className={cn('tabular', count === PHRASE_LENGTH ? 'text-ds-success' : 'text-ds-text-secondary')}>
            {t('onboarding.import.count', { defaultValue: '{{count}} of 12 words', count })}
          </Subheadline>
        )}
        actions={(
          <>
            {canPaste && (
              <FieldPill before={<ClipboardPaste className="size-4" aria-hidden />} onClick={() => void paste()}>
                {t('onboarding.import.paste', 'Paste')}
              </FieldPill>
            )}
            <FieldCircle aria-label={t('onboarding.import.scan', 'Scan QR code')} onClick={() => void handleOpenQRScanner()}>
              <ScanLine className="size-[18px]" />
            </FieldCircle>
          </>
        )}
      />

      {/* QuickType-like row: up to four 36 pt chips, 8 pt apart, scrolling sideways. */}
      {suggestions.length > 0 && (
        <div role="listbox" aria-label={t('onboarding.import.suggestions', 'Suggestions')} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {suggestions.map(word => (
            <Chip
              key={word}
              Component="button"
              type="button"
              mode="elevated"
              role="option"
              aria-selected={false}
              // Keep the keyboard up: don't move focus off the field.
              onPointerDown={e => e.preventDefault()}
              onClick={() => pickSuggestion(word)}
              className="!h-11 shrink-0 !rounded-input !bg-ds-surface !px-4 !shadow-none outline-none active:opacity-70 focus-visible:ring-2 focus-visible:ring-ds-accent [&>*]:!text-ds-text"
            >
              {word}
            </Chip>
          ))}
        </div>
      )}

      {/* One centred line under the field: a footnote with a lock while all
          is well (like the seed screen), the problem when there is one. */}
      {status.error || status.ok
        ? (
            <Subheadline level="2" Component="p" id={statusId} aria-live="polite" className={cn('flex min-h-6 items-start justify-center gap-1.5 text-balance px-2 text-center', status.error ? 'text-ds-destructive' : 'text-ds-success')}>
              {status.ok && <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />}
              {status.text}
            </Subheadline>
          )
        : (
            <Caption level="1" Component="p" id={statusId} aria-live="polite" className="flex min-h-6 items-center justify-center gap-1.5 text-balance px-2 text-center text-ds-text-secondary">
              <Lock aria-hidden className="size-3.5 shrink-0" strokeWidth={2.2} />
              {status.text}
            </Caption>
          )}

      {/* Nothing typed yet: what this takes and where it goes, instead of an
          empty band. It steps aside as soon as words come in. */}
      {count === 0 && !focused && (
        <m.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: 0.1, ease: EASE_IOS }}>
          <Section className="[&>section]:!mx-0">
            <Cell multiline before={<SettingsIcon color="green"><KeyRound /></SettingsIcon>} subtitle={t('onboarding.import.anyPhraseSub', 'From TronLink, Trust Wallet, TokenPocket and others.')}>
              {t('onboarding.import.anyPhrase', 'Any 12-word TRON phrase')}
            </Cell>
            <Cell multiline before={<SettingsIcon color="blue"><ShieldCheck /></SettingsIcon>} subtitle={t('onboarding.import.staysSub', 'Encrypted with your passcode before it’s saved.')}>
              {t('onboarding.import.stays', 'Only you can unlock it')}
            </Cell>
          </Section>
        </m.div>
      )}

      <StepActions
        className="-mx-0"
        primary={{ label: buttonLabel, loading: isLoading, disabled: !canSubmit, onClick: submit }}
      />
    </form>
  )
}
