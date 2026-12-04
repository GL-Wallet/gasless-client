import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { BookmarkPlus, Check } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { MAX_LABEL, useAddressBookStore } from '../model/address-book'

/** "Save as contact" under a valid Send address (VITE_FF_ADDRESS_BOOK). */
export function SaveContactInline({ address }: { address: string }) {
  const { t } = useTranslation()
  const { entries, saveLabel } = useAddressBookStore()
  const existing = entries.find(e => e.address === address)
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState(existing?.label ?? '')

  if (existing?.label && !editing) {
    return (
      <button
        type="button"
        className="flex items-center gap-1 text-xs text-muted-foreground"
        onClick={() => setEditing(true)}
      >
        <Check className="size-3.5 text-green-500" />
        {t('social.addressBook.saved', 'Saved as')}
        {' '}
        <span className="font-medium text-foreground">{existing.label}</span>
      </button>
    )
  }

  if (!editing) {
    return (
      <button
        type="button"
        className="flex items-center gap-1 text-xs text-blue-500"
        onClick={() => setEditing(true)}
      >
        <BookmarkPlus className="size-3.5" />
        {t('social.addressBook.save', 'Save as contact')}
      </button>
    )
  }

  const submit = async () => {
    await saveLabel(address, label)
    setEditing(false)
    toast.success(t('social.addressBook.savedToast', 'Contact saved'))
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        autoFocus
        value={label}
        maxLength={MAX_LABEL}
        placeholder={t('social.addressBook.labelPlaceholder', 'Name, e.g. Mom')}
        onChange={e => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
        }}
        className="h-9 text-sm bg-transparent"
      />
      <Button type="button" size="sm" variant="outline" onClick={submit}>
        {t('social.common.save', 'Save')}
      </Button>
    </div>
  )
}
