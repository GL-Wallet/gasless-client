import { hapticNotify } from '@/shared/lib/telegram'
import { Button, Cell, Input, Section } from '@telegram-apps/telegram-ui'
import { BookmarkPlus, Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_LABEL, useAddressBookStore } from '../model/address-book'
import { useSnack } from './kit/Snack'

/** "Save as contact" under a valid Send address (VITE_FF_ADDRESS_BOOK): TGUI Cell, Input and Snackbar. */
export function SaveContactInline({ address }: { address: string }) {
  const { t } = useTranslation()
  const { entries, saveLabel } = useAddressBookStore()
  const existing = entries.find(e => e.address === address)
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState(existing?.label ?? '')
  const { snack, show } = useSnack()

  const submit = async () => {
    await saveLabel(address, label)
    setEditing(false)
    hapticNotify('success')
    show(t('social.addressBook.savedToast', 'Contact saved'))
  }

  return (
    <>
      {editing
        ? (
            <Section className="[&>div]:!rounded-2xl">
              <Input
                autoFocus
                aria-label={t('social.addressBook.labelLabel', 'Contact name')}
                value={label}
                maxLength={MAX_LABEL}
                placeholder={t('social.addressBook.labelPlaceholder', 'Name, e.g. Mom')}
                onChange={e => setLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void submit()
                  }
                }}
                after={<Button type="button" mode="bezeled" size="s" className="min-h-11" disabled={!label.trim()} onClick={() => void submit()}>{t('social.common.save', 'Save')}</Button>}
              />
            </Section>
          )
        : (
            <Section className="[&>div]:!rounded-2xl">
              <Cell
                before={existing?.label ? <Check className="size-5 text-ds-success" aria-hidden /> : <BookmarkPlus className="size-5 text-ds-link" aria-hidden />}
                onClick={() => setEditing(true)}
                after={existing?.label ? <span className="text-[color:var(--social-link)]">{t('social.addressBook.edit', 'Edit')}</span> : undefined}
              >
                {existing?.label
                  ? t('social.addressBook.savedAs', { defaultValue: 'Saved as {{name}}', name: existing.label })
                  : <span className="text-[color:var(--social-link)]">{t('social.addressBook.save', 'Save as contact')}</span>}
              </Cell>
            </Section>
          )}
      {snack}
    </>
  )
}
