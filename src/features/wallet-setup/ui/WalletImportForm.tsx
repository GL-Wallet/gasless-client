import type { PropsWithClassname } from '@/shared/types/react'
import type { KeyboardEvent } from 'react'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Button, IconButton } from '@telegram-apps/telegram-ui'
import { CircleCheck, ClipboardPaste, ScanLine } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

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
  const suggestions = focused && typingWord
    ? suggestSeedWords(typingWord, 3)
    : fixing
      ? closestSeedWords(finished[unknownAt], 3)
      : []
  const serverError = form.formState.errors.seedPhrase?.message
  const canSubmit = count === PHRASE_LENGTH && words.every(isSeedWord)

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

  const submit = () => {
    if (isLoading)
      return
    setTouched(true)
    if (!canSubmit) {
      hapticNotify('error')
      fieldRef.current?.focus()
      return
    }
    const phrase = words.join(' ')
    if (!isValidSeedPhrase(phrase)) {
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
  else if (checksumError || (canSubmit && !typingWord && !isValidSeedPhrase(words.join(' ')))) {
    status = { error: true, text: t('onboarding.import.checksum', 'These 12 words don’t make a valid phrase. Check the spelling and the order.') }
  }
  else if (serverError) {
    status = { error: true, text: serverError }
  }
  else if (canSubmit) {
    status = { error: false, ok: true, text: t('onboarding.import.ready', 'Phrase looks valid.') }
  }
  else {
    status = { error: false, text: t('onboarding.import.hint', 'Type your phrase only here. Never share it with anyone.') }
  }

  const buttonLabel = t('onboarding.import.button', 'Import wallet')
  const isNative = useMainButton({
    text: buttonLabel,
    onClick: submit,
    enabled: canSubmit,
    loading: isLoading,
  })

  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className={cn('flex grow flex-col gap-3', props.className)}
    >
      <div className={cn('overflow-hidden rounded-2xl border-[1.5px] bg-ds-surface', status.error ? 'border-ds-destructive' : 'border-transparent focus-within:border-ds-accent')}>
        <label htmlFor={`${statusId}-field`} className="sr-only">{t('wallet.setup.import.fieldLabel')}</label>
        <textarea
          id={`${statusId}-field`}
          ref={fieldRef}
          value={value}
          rows={4}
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
          aria-invalid={status.error || undefined}
          aria-describedby={statusId}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          {...{ enterkeyhint: 'done' }}
          data-1p-ignore
          data-lpignore="true"
          className="block min-h-[8.5rem] w-full resize-none bg-transparent px-4 pt-4 text-body leading-7 text-ds-text caret-ds-accent outline-none placeholder:text-ds-text-secondary"
        />
        <div className="flex items-center justify-between gap-2 pb-1 pl-4 pr-1">
          <span className={cn('tabular text-footnote', count === PHRASE_LENGTH ? 'text-ds-success' : 'text-ds-text-secondary')}>
            {t('onboarding.import.count', { defaultValue: '{{count}} of 12 words', count })}
          </span>
          <div className="flex items-center">
            {canPaste && (
              <Button type="button" mode="plain" size="m" className="min-h-11" before={<ClipboardPaste className="size-5" aria-hidden />} onClick={() => void paste()}>
                {t('onboarding.import.paste', 'Paste')}
              </Button>
            )}
            <IconButton type="button" mode="plain" size="l" className="!size-11" aria-label={t('onboarding.import.scan', 'Scan QR code')} onClick={() => void handleOpenQRScanner()}>
              <ScanLine className="size-6" />
            </IconButton>
          </div>
        </div>
      </div>

      {suggestions.length > 0 && (
        <div role="listbox" aria-label={t('onboarding.import.suggestions', 'Suggestions')} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {suggestions.map(word => (
            <button
              key={word}
              type="button"
              role="option"
              aria-selected={false}
              // Keep the keyboard up: don't move focus off the field.
              onPointerDown={e => e.preventDefault()}
              onClick={() => pickSuggestion(word)}
              className="h-11 shrink-0 rounded-full bg-ds-surface px-4 text-callout text-ds-text outline-none active:bg-ds-fill-strong focus-visible:ring-2 focus-visible:ring-ds-accent"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <p id={statusId} aria-live="polite" className={cn('flex min-h-10 gap-1.5 px-1 text-subhead', status.error ? 'text-ds-destructive' : status.ok ? 'text-ds-success' : 'text-ds-text-secondary')}>
        {status.ok && <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />}
        {status.text}
      </p>

      {!isNative && (
        <Button type="submit" mode="filled" size="l" stretched className="!flex-none mt-auto" loading={isLoading} disabled={!canSubmit}>
          {buttonLabel}
        </Button>
      )}
    </form>
  )
}
