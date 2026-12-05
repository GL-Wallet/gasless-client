import { Caption } from '@telegram-apps/telegram-ui'
import { ClipboardPaste, ScanLine } from 'lucide-react'
import { useState } from 'react'
/**
 * /__visual?forms: dev-only gallery of the shared form layer (src/shared/ui/form),
 * every control in its states, for the kit audit (docs/design/system/KIT-AUDIT.md).
 */
import { AddressField, FieldCircle, FieldPill, SearchField, TextArea, TextField } from '@/shared/ui/form'

export function FormKitGallery() {
  const [search, setSearch] = useState('')
  const [searchFilled, setSearchFilled] = useState('Mom')
  const [address, setAddress] = useState('')
  const [bad, setBad] = useState('TXYZ123')
  const [good, setGood] = useState('TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit')
  const [note, setNote] = useState('Dinner on Friday')
  const [phrase, setPhrase] = useState('')
  return (
    <div className="flex flex-col gap-5 px-4 py-6">
      <Caption level="1" className="text-ds-text-secondary">SearchField</Caption>
      <SearchField data-shot="search" value={search} onValueChange={setSearch} />
      <SearchField value={searchFilled} onValueChange={setSearchFilled} />
      <Caption level="1" className="text-ds-text-secondary">AddressField: empty, invalid, valid</Caption>
      <AddressField aria-label="To" placeholder="TRON address" value={address} onValueChange={setAddress} onPaste={() => setAddress('TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit')} onScan={() => {}} hint="Paste or scan an address" />
      <AddressField aria-label="To" placeholder="TRON address" value={bad} onValueChange={setBad} onPaste={() => {}} onScan={() => {}} error="This is not a TRON address" />
      <AddressField aria-label="To" placeholder="TRON address" value={good} onValueChange={setGood} onPaste={() => {}} onScan={() => {}} success="Valid TRON address" />
      <Caption level="1" className="text-ds-text-secondary">TextField: label, counter, helper</Caption>
      <TextField label="Note" value={note} maxLength={40} counter onChange={e => setNote(e.target.value)} helper="The payer sees the note." />
      <Caption level="1" className="text-ds-text-secondary">TextArea: footer and actions inside</Caption>
      <TextArea
        aria-label="Recovery phrase"
        rows={4}
        value={phrase}
        placeholder="Enter or paste 12 words"
        onChange={e => setPhrase(e.target.value)}
        footer={<Caption level="1" className="text-ds-text-secondary">0 of 12 words</Caption>}
        actions={(
          <>
            <FieldPill before={<ClipboardPaste className="size-4" aria-hidden />}>Paste</FieldPill>
            <FieldCircle aria-label="Scan"><ScanLine className="size-[18px]" /></FieldCircle>
          </>
        )}
      />
    </div>
  )
}
