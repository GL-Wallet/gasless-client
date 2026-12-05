import { Button, Cell } from '@telegram-apps/telegram-ui'
import { BookmarkPlus, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_LABEL, useAddressBookStore } from '@/features/social/model/address-book'
import { hapticNotify } from '@/shared/lib/telegram'
import { TextField } from '@/shared/ui/form'

/**
 * "Save as contact" under a valid recipient (flag socialPayments). Labels live
 * in Telegram CloudStorage (address_book_v1, spec 003 §3), never on our server.
 * Returns one Cell, for a TGUI Section.
 */
export function SaveContact({ address, onSaved }: { address: string, onSaved?: (label: string | undefined) => void }) {
  const { t } = useTranslation()
  const { entries, saveLabel } = useAddressBookStore()
  const existing = entries.find(e => e.address === address)?.label
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState(existing ?? '')
  const [saving, setSaving] = useState(false)

  if (!editing) {
    return (
      <Cell
        Component="button"
        type="button"
        className="w-full text-left"
        before={existing ? <Pencil className="size-5 text-ds-link" aria-hidden /> : <BookmarkPlus className="size-5 text-ds-link" aria-hidden />}
        onClick={() => {
          setLabel(existing ?? '')
          setEditing(true)
        }}
      >
        <span className="text-ds-link-strong">
          {existing ? t('send.contact.rename', 'Rename contact') : t('send.contact.save', 'Save as contact')}
        </span>
      </Cell>
    )
  }

  const submit = async () => {
    setSaving(true)
    try {
      await saveLabel(address, label)
      hapticNotify('success')
      onSaved?.(label.trim() || undefined)
      setEditing(false)
    }
    finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="flex items-center gap-2 px-4 py-2"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <TextField
        autoFocus
        className="min-w-0 flex-1"
        value={label}
        maxLength={MAX_LABEL}
        aria-label={t('send.contact.name', 'Contact name')}
        placeholder={t('send.contact.placeholder', 'Name, e.g. Mom')}
        onChange={e => setLabel(e.target.value)}
      />
      <Button type="submit" size="m" mode="bezeled" className="min-h-11" loading={saving}>
        {t('send.contact.saveButton', 'Save')}
      </Button>
    </form>
  )
}
