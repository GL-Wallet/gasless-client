import type { TFunction } from 'i18next'
import type { BatchRowInput, RowError, RowFlags } from './Batch.model/parse'
import type { SavedListMeta } from './Batch.model/saved-lists'
import NumberFlow from '@number-flow/react'
import { useQuery } from '@tanstack/react-query'
import { Button, ButtonCell, Cell, IconButton, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { ClipboardPaste, Download, FileUp, History, ListPlus, Merge, PenLine, Plus, Save, Trash2, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate, useHistoryState } from 'wouter/use-browser-location'
import { useWallet } from '@/entities/wallet'
import { useAddressBookStore } from '@/features/social/model/address-book'
import { USDT_CONTRACT_ADDRESS } from '@/kernel/tron/config'
import { batch } from '@/shared/api/batch'
import { fee } from '@/shared/api/fee'
import { ROUTES } from '@/shared/constants/routes'
import { listStagger, SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { TextArea, TextField } from '@/shared/ui/form'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { AmountDisplay, InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { PayrollSteps } from './Batch.components/PayrollSteps'
import { MAX_BATCH_LENGTH, MIN_BATCH_LENGTH } from './Batch.constants'
import { downloadTemplate, FILE_ACCEPT, FileTooLarge, readTextFile } from './Batch.model/files'
import { fixedUnits, flagRows, mergeDuplicates, NAME_MAX, parseBatchText, unitsToNumber, validateRow } from './Batch.model/parse'
import { LIST_NAME_MAX, listSavedLists, ListTooLarge, listToText, loadList, saveList } from './Batch.model/saved-lists'

/** TRX per transfer on top of the relay fee (same constant as the review, CreateBatch). */
const BANDWIDTH_PER_TX = 0.35

export function rowErrorText(error: RowError, t: TFunction): string {
  const map: Record<RowError, string> = {
    address_missing: t('payroll.err.addressMissing', 'No address'),
    address_invalid: t('payroll.err.addressInvalid', 'Invalid TRON address'),
    address_self: t('payroll.err.addressSelf', 'This is your own address'),
    address_contract: t('payroll.err.addressContract', 'This is the USDT contract, not a wallet'),
    amount_missing: t('payroll.err.amountMissing', 'No amount'),
    amount_invalid: t('payroll.err.amountInvalid', 'Unreadable amount'),
    amount_zero: t('payroll.err.amountZero', 'The amount must be above 0'),
    amount_decimals: t('payroll.err.amountDecimals', 'At most 6 decimals'),
    amount_ambiguous: t('payroll.err.amountAmbiguous', 'Unclear amount: write 1234 or 1.234 in full (e.g. 1234.00)'),
    amount_too_big: t('payroll.err.amountTooBig', 'The amount is too large'),
    amount_split: t('payroll.err.amountSplit', 'The amount looks split in two: use a dot for decimals or ; between columns'),
    name_long: t('payroll.err.nameLong', { defaultValue: 'Name over {{max}} characters', max: NAME_MAX }),
    note_long: t('payroll.err.noteLong', 'Note over 128 characters'),
  }
  return map[error]
}

const short = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a || '—')

interface Row extends BatchRowInput { key: number }

/**
 * Create a batch (BATCH-RESEARCH b/c/d): pick a source (file, paste from a sheet,
 * by hand, a saved list, a previous batch), then fix the rows in place, then
 * continue to the existing review and signing (CREATE_BATCH, unchanged: the
 * hand-off is still `{ txs: [{ address, amount }] }`, amounts in USDT).
 */
export function PrepareBatch() {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const lng = i18n.language
  const [rows, setRows] = useState<Row[] | null>(null)
  const nextKey = useRef(1)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [editing, setEditing] = useState<Row | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [listName, setListName] = useState('')
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [accept, setAccept] = useState<string | undefined>(FILE_ACCEPT)

  const options = { self: wallet.address, contract: USDT_CONTRACT_ADDRESS }
  const book = useAddressBookStore()
  useEffect(() => {
    if (!book.loaded)
      void book.load()
  }, [book])
  const batches = batch.getBatches.useQuery({ retry: 1 })
  const saved = useQuery({ queryKey: ['payroll-lists'], queryFn: listSavedLists })
  const feeRange = useQuery({ queryKey: ['fees-range', 'TRON', 'USDT'], queryFn: () => fee.getFeesRange.fetcher({ network: 'TRON', asset: 'USDT' }), staleTime: 60_000, retry: 1 })

  const known = useMemo(() => {
    const set = new Set<string>(book.entries.map(e => e.address))
    for (const b of batches.data ?? []) {
      for (const tx of b.txs) set.add(tx.address)
    }
    return set
  }, [book.entries, batches.data])

  const withKeys = (list: BatchRowInput[]): Row[] => list.map(r => ({ ...r, key: nextKey.current++ }))
  // "Repeat" from a finished batch arrives as history state: load it once.
  const repeatState = (useHistoryState() as { repeat?: { address: string, amount: number }[] } | null)?.repeat
  const repeated = useRef(false)
  const load = (text: string, source: string) => {
    const { rows: parsed } = parseBatchText(text, options)
    if (!parsed.length) {
      hapticNotify('error')
      toast.error(t('payroll.src.nothing', 'No lines found. One recipient per line: address and amount.'))
      return
    }
    setRows(prev => [...(prev ?? []), ...withKeys(parsed)])
    const bad = parsed.filter(r => r.errors.length).length
    hapticNotify(bad ? 'warning' : 'success')
    toast(bad
      ? t('payroll.src.loadedBad', { defaultValue: '{{source}}: {{count}} lines, {{bad}} to fix', source, count: parsed.length, bad })
      : t('payroll.src.loaded', { defaultValue: '{{source}}: {{count}} lines', source, count: parsed.length }))
  }

  const onFile = async (file: File | undefined) => {
    if (!file)
      return
    try {
      load(await readTextFile(file), file.name)
    }
    catch (e) {
      hapticNotify('error')
      toast.error(e instanceof FileTooLarge
        ? t('payroll.src.tooLarge', 'The file is over 1 MB. Keep only the address and amount columns.')
        : t('payroll.src.readFailed', 'Could not read the file. Save it as CSV (UTF-8) and try again.'))
    }
  }
  const pickFile = () => {
    hapticImpact('light')
    fileRef.current?.click()
  }

  const repeatBatch = (txs: { address: string, amount: number }[]) => {
    load(listToText(txs.map(tx => ({ address: tx.address, amount: tx.amount.toFixed(6) }))), t('payroll.src.previous', 'Previous batch'))
  }
  useEffect(() => {
    if (repeatState?.length && !repeated.current) {
      repeated.current = true
      repeatBatch(repeatState)
    }
  })
  const openSaved = async (meta: SavedListMeta) => {
    const list = await loadList(meta).catch(() => null)
    if (!list) {
      toast.error(t('payroll.src.listMissing', 'This list could not be read. Delete it and save it again.'))
      return
    }
    load(listToText(list.rows), list.name)
  }

  const list = rows ?? []
  const flags = flagRows(list, known)
  const invalid = list.filter(r => r.errors.length)
  const valid = list.filter(r => !r.errors.length)
  const duplicates = flags.filter(f => f.duplicate).length
  const totalUnits = valid.reduce((s, r) => s + (r.units ?? 0n), 0n)
  const total = unitsToNumber(totalUnits)
  const feeTrx = feeRange.data ? valid.length * (feeRange.data.maxFee + BANDWIDTH_PER_TX) : undefined
  const shortUsdt = total > wallet.balances.USDT
  const shortTrx = feeTrx !== undefined && feeTrx > wallet.balances.TRX
  const inRange = valid.length >= MIN_BATCH_LENGTH && valid.length <= MAX_BATCH_LENGTH
  const canContinue = !!rows && invalid.length === 0 && inRange && !shortUsdt && feeTrx !== undefined && !shortTrx

  const blocker = !rows
    ? null
    : invalid.length
      ? t('payroll.cta.fix', { defaultValue: 'Fix or skip {{count}} rows', count: invalid.length })
      : valid.length < MIN_BATCH_LENGTH
        ? t('payroll.cta.needMore', { defaultValue: 'Add at least {{min}} recipients', min: MIN_BATCH_LENGTH })
        : valid.length > MAX_BATCH_LENGTH
          ? t('payroll.cta.tooMany', { defaultValue: 'At most {{max}} per batch', max: MAX_BATCH_LENGTH })
          : shortUsdt
            ? t('payroll.cta.shortUsdt', 'Total exceeds balance')
            : feeTrx === undefined
              ? (feeRange.isError ? t('payroll.cta.feeFailed', 'Could not load the fee') : t('payroll.cta.feeLoading', 'Loading the fee…'))
              : shortTrx
                ? t('payroll.cta.shortTrx', 'Not enough TRX for the fee')
                : null

  const proceed = () => {
    if (!canContinue)
      return
    navigate(ROUTES.CREATE_BATCH, { state: { txs: valid.map(r => ({ address: r.address, amount: unitsToNumber(r.units!) })) } })
  }
  const sheetOpen = pasteOpen || !!editing || saveOpen
  useMainButton(rows && !sheetOpen
    ? { text: blocker ?? t('payroll.create.continueCount', { defaultValue: 'Review {{count}} transfers', count: valid.length }), onClick: proceed, enabled: canContinue }
    : null)

  const remove = (key: number) => {
    hapticSelection()
    setRows(prev => (prev ?? []).filter(r => r.key !== key))
  }
  const saveEdit = (row: Row) => {
    const next = { ...validateRow(row, options), key: row.key }
    setRows((prev) => {
      const all = prev ?? []
      return all.some(r => r.key === row.key) ? all.map(r => (r.key === row.key ? next : r)) : [...all, next]
    })
    setEditing(null)
  }
  const doSaveList = async () => {
    setSaving(true)
    try {
      await saveList(listName || t('payroll.save.default', 'Payroll'), valid.map(r => ({ address: r.address, amount: fixedUnits(r.units!), name: r.name, note: r.note })))
      hapticNotify('success')
      toast.success(t('payroll.save.done', 'List saved. Find it under “Saved lists” next time.'))
      setSaveOpen(false)
      void saved.refetch()
    }
    catch (e) {
      hapticNotify('error')
      toast.error(e instanceof ListTooLarge ? t('payroll.save.tooLarge', 'This list is too large to save in Telegram. Remove notes or split it.') : t('payroll.save.failed', 'Could not save the list. Try again.'))
    }
    finally {
      setSaving(false)
    }
  }

  const fileInput = (
    // kit-exception: the native file picker has no TGUI equivalent; it stays invisible.
    <input
      ref={fileRef}
      type="file"
      accept={accept}
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      data-testid="batch-file"
      onChange={(e) => {
        void onFile(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  const previous = (batches.data ?? []).slice(0, 3)

  return (
    <div className="flex flex-1 flex-col gap-5 [&_section]:!m-0" data-testid="batch-prepare">
      <PayrollSteps step={1} />
      {fileInput}

      {!rows && (
        <>
          <div className="flex flex-col items-center gap-2 text-center">
            <Sticker name={STICKER_FOR.payrollIntro} size={72} />
            <Subheadline level="1" Component="p" className="max-w-[300px] text-balance !text-ds-text-secondary">
              {t('payroll.src.lead', 'USDT on TRON. Up to 100 recipients, one review, one signature.')}
            </Subheadline>
          </div>
          <m.div variants={listStagger.container} initial="hidden" animate="show" className="flex flex-col gap-5">
            <m.div variants={listStagger.item}>
              <InsetSection header={t('payroll.src.title', 'Add recipients')}>
                <NavCell
                  Component="button"
                  type="button"
                  className="w-full text-left"
                  data-testid="batch-src-file"
                  before={<SettingsIcon color="blue"><FileUp /></SettingsIcon>}
                  subtitle={t('payroll.src.fileSub', 'CSV or TXT, from Excel or Sheets')}
                  onClick={pickFile}
                >
                  {t('payroll.src.file', 'Upload a file')}
                </NavCell>
                <NavCell
                  Component="button"
                  type="button"
                  className="w-full text-left"
                  data-testid="batch-src-paste"
                  before={<SettingsIcon color="green"><ClipboardPaste /></SettingsIcon>}
                  // The string is 44 chars; TGUI's Cell subtitle neither wraps nor ellipsises it,
                  // so at 390 pt it was cut mid-word ("...or Google Sh"). Wrap instead of clip.
                  subtitle={<span className="block text-pretty">{t('payroll.src.pasteSub', 'Copy the columns from Excel or Google Sheets')}</span>}
                  onClick={() => setPasteOpen(true)}
                >
                  {t('payroll.src.paste', 'Paste from a spreadsheet')}
                </NavCell>
                <NavCell
                  Component="button"
                  type="button"
                  className="w-full text-left"
                  data-testid="batch-src-manual"
                  before={<SettingsIcon color="orange"><PenLine /></SettingsIcon>}
                  subtitle={t('payroll.src.manualSub', 'One recipient at a time')}
                  onClick={() => {
                    setRows([])
                    setEditing({ key: nextKey.current++, line: 0, address: '', amountText: '', units: null, errors: [] })
                  }}
                >
                  {t('payroll.src.manual', 'Add by hand')}
                </NavCell>
              </InsetSection>
            </m.div>

            {(saved.data?.length ?? 0) > 0 && (
              <m.div variants={listStagger.item}>
                <InsetSection header={t('payroll.src.saved', 'Saved lists')}>
                  {saved.data!.map(meta => (
                    <NavCell
                      key={meta.id}
                      Component="button"
                      type="button"
                      className="w-full text-left"
                      before={<SettingsIcon color="purple"><ListPlus /></SettingsIcon>}
                      subtitle={t('payroll.src.savedSub', { defaultValue: '{{count}} recipients', count: meta.count })}
                      onClick={() => void openSaved(meta)}
                    >
                      {meta.name}
                    </NavCell>
                  ))}
                </InsetSection>
              </m.div>
            )}

            {previous.length > 0 && (
              <m.div variants={listStagger.item}>
                <InsetSection header={t('payroll.src.repeat', 'Repeat a previous batch')}>
                  {previous.map(b => (
                    <NavCell
                      key={b.id}
                      Component="button"
                      type="button"
                      className="w-full text-left"
                      data-testid="batch-src-repeat"
                      before={<SettingsIcon color="gray"><History /></SettingsIcon>}
                      subtitle={t('payroll.src.repeatSub', { defaultValue: '{{count}} recipients', count: b.txs.length })}
                      onClick={() => repeatBatch(b.txs)}
                    >
                      {`${new Intl.NumberFormat(lng, { maximumFractionDigits: 6 }).format(b.txs.reduce((s, tx) => s + tx.amount, 0))} USDT`}
                    </NavCell>
                  ))}
                </InsetSection>
              </m.div>
            )}

            <m.div variants={listStagger.item} className="flex flex-col items-center gap-1">
              <Button mode="plain" size="m" className="!min-h-11" before={<Download className="size-4" aria-hidden />} onClick={() => void downloadTemplate()} data-testid="batch-template">
                {t('payroll.src.template', 'Download the template')}
              </Button>
              {accept && (
                <Button mode="plain" size="s" className="!min-h-11 !text-ds-text-secondary" onClick={() => setAccept(undefined)}>
                  {t('payroll.src.greyed', 'Files greyed out? Show all files')}
                </Button>
              )}
            </m.div>
          </m.div>
        </>
      )}

      {rows && (
        <>
          {/* Summary: what will leave the wallet, live. */}
          <m.div layout transition={SPRING.layout} className="walt-card flex flex-col items-center px-4 pb-4 pt-5 text-center" data-testid="batch-summary">
            <AmountDisplay
              size="r"
              unit="USDT"
              value={<NumberFlow value={total} locales={lng} format={{ maximumFractionDigits: 6 }} className={cn(shortUsdt && 'text-ds-danger')} />}
            />
            <Subheadline level="1" Component="p" className="mt-1 !text-ds-text-secondary">
              {t('payroll.sum.line', { defaultValue: '{{count}} recipients · fee ≈ {{fee}} TRX', count: valid.length, fee: feeTrx === undefined ? '…' : new Intl.NumberFormat(lng, { maximumFractionDigits: 2 }).format(feeTrx) })}
            </Subheadline>
            <Subheadline level="2" Component="p" className={cn('tabular mt-1', shortUsdt || shortTrx ? 'text-ds-danger' : '!text-ds-text-secondary')}>
              {t('payroll.sum.balance', {
                defaultValue: 'Balance {{usdt}} USDT · {{trx}} TRX',
                usdt: new Intl.NumberFormat(lng, { maximumFractionDigits: 2 }).format(wallet.balances.USDT),
                trx: new Intl.NumberFormat(lng, { maximumFractionDigits: 2 }).format(wallet.balances.TRX),
              })}
            </Subheadline>
          </m.div>

          {(invalid.length > 0 || duplicates > 0) && (
            <div className="flex flex-wrap justify-center gap-2">
              {invalid.length > 0 && (
                <Button
                  mode="bezeled"
                  size="s"
                  className="!rounded-pill"
                  data-testid="batch-skip-invalid"
                  before={<Trash2 className="size-4" aria-hidden />}
                  onClick={() => {
                    hapticSelection()
                    setRows(prev => (prev ?? []).filter(r => !r.errors.length))
                  }}
                >
                  {t('payroll.rows.skip', { defaultValue: 'Skip {{count}} invalid rows', count: invalid.length })}
                </Button>
              )}
              {duplicates > 0 && (
                <Button
                  mode="bezeled"
                  size="s"
                  className="!rounded-pill"
                  data-testid="batch-merge"
                  before={<Merge className="size-4" aria-hidden />}
                  onClick={() => {
                    hapticSelection()
                    setRows(prev => withKeys(mergeDuplicates(prev ?? [])))
                  }}
                >
                  {t('payroll.rows.merge', 'Merge duplicates')}
                </Button>
              )}
            </div>
          )}

          <InsetSection header={t('payroll.rows.title', { defaultValue: 'Recipients · {{count}}', count: list.length })} data-testid="batch-rows">
            <AnimatePresence initial={false}>
              {list.map((r, i) => (
                <m.div
                  key={r.key}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.03 } }}
                  exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}
                >
                  <RowCell row={r} flags={flags[i]} t={t} lng={lng} onEdit={() => setEditing(r)} onRemove={() => remove(r.key)} />
                </m.div>
              ))}
            </AnimatePresence>
            <ButtonCell before={<Plus className="size-5" aria-hidden />} data-testid="batch-add-row" onClick={() => setEditing({ key: nextKey.current++, line: 0, address: '', amountText: '', units: null, errors: [] })}>
              {t('payroll.rows.add', 'Add recipient')}
            </ButtonCell>
          </InsetSection>

          <div className="flex flex-wrap justify-center gap-1">
            <Button mode="plain" size="s" before={<FileUp className="size-4" aria-hidden />} onClick={pickFile}>{t('payroll.rows.addFile', 'Add from a file')}</Button>
            <Button mode="plain" size="s" before={<ClipboardPaste className="size-4" aria-hidden />} onClick={() => setPasteOpen(true)}>{t('payroll.rows.addPaste', 'Paste more')}</Button>
            {valid.length >= MIN_BATCH_LENGTH && (
              <Button mode="plain" size="s" before={<Save className="size-4" aria-hidden />} data-testid="batch-save-list" onClick={() => setSaveOpen(true)}>{t('payroll.rows.save', 'Save as payroll list')}</Button>
            )}
            <Button mode="plain" size="s" className="!text-ds-text-secondary" onClick={() => setRows(null)}>{t('payroll.rows.restart', 'Start over')}</Button>
          </div>
        </>
      )}

      <FloatingSheet
        open={pasteOpen}
        onOpenChange={setPasteOpen}
        title={t('payroll.paste.title', 'Paste recipients')}
        actions={{ primary: { label: t('payroll.paste.read', 'Read the lines'), disabled: !pasteText.trim(), onClick: () => {
          load(pasteText, t('payroll.paste.source', 'Pasted'))
          setPasteText('')
          setPasteOpen(false)
        } } }}
      >
        <div className="flex flex-col gap-2 px-4 pb-2">
          <TextArea
            autoFocus
            data-testid="batch-paste"
            rows={7}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label={t('payroll.paste.title', 'Paste recipients')}
            placeholder={'TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit\t150,00\tAnna\nTHQbYWkPDChusW8gNSmrsHeM3Nd8NgrawJ\t75.5\tBob'}
            value={pasteText}
            onChange={e => setPasteText(e.target.value)}
          />
          <Subheadline level="2" Component="p" className="px-2 !text-ds-text-secondary">
            {t('payroll.paste.hint', 'One recipient per line: address, amount, then an optional name and note. Tabs, commas, semicolons or spaces between them.')}
          </Subheadline>
        </div>
      </FloatingSheet>

      <RowEditor row={editing} onClose={() => setEditing(null)} onSave={saveEdit} t={t} />

      <FloatingSheet
        open={saveOpen}
        onOpenChange={setSaveOpen}
        title={t('payroll.save.title', 'Save as payroll list')}
        actions={{ primary: { label: t('payroll.save.button', 'Save list'), loading: saving, onClick: () => void doSaveList() } }}
      >
        <div className="px-4 pb-2">
          <TextField
            autoFocus
            helper={t('payroll.save.footer', 'Saved in your Telegram cloud. Next month, pick it under “Saved lists” and check the amounts.')}
            aria-label={t('payroll.save.name', 'List name')}
            placeholder={t('payroll.save.placeholder', 'e.g. Team payroll')}
            maxLength={LIST_NAME_MAX}
            value={listName}
            onChange={e => setListName(e.target.value)}
          />
        </div>
      </FloatingSheet>
    </div>
  )
}

function Chip({ tone, children }: { tone: 'danger' | 'warning' | 'accent' | 'neutral', children: string }) {
  return (
    <Subheadline
      level="2"
      weight="3"
      Component="span"
      className={cn(
        'inline-flex h-[22px] max-w-full items-center truncate rounded-pill px-2',
        tone === 'danger' && 'bg-ds-danger/15 text-ds-danger',
        tone === 'warning' && 'bg-ds-warning/15 text-ds-warning',
        tone === 'accent' && 'bg-ds-accent/15 text-ds-link',
        tone === 'neutral' && 'bg-ds-fill text-ds-text-secondary',
      )}
    >
      {children}
    </Subheadline>
  )
}

function RowCell({ row, flags, t, lng, onEdit, onRemove }: { row: Row, flags: RowFlags, t: TFunction, lng: string, onEdit: () => void, onRemove: () => void }) {
  const bad = row.errors.length > 0
  const where = row.line ? t('payroll.rows.line', { defaultValue: 'Line {{n}}', n: row.line }) : t('payroll.rows.manual', 'Added by hand')
  return (
    <Cell
      Component="div"
      multiline
      data-testid="batch-row"
      data-invalid={bad || undefined}
      before={row.address && !row.errors.includes('address_invalid') && !row.errors.includes('address_missing')
        ? <IdentityAvatar address={row.address} />
        : <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-danger/15 text-ds-danger"><X className="size-5" /></span>}
      subtitle={(
        <span className="mt-1 flex flex-wrap gap-1">
          {bad && <Chip tone="danger">{`${where}: ${rowErrorText(row.errors[0], t)}`}</Chip>}
          {!bad && flags.lookalike && <Chip tone="warning">{t('payroll.rows.lookalike', { defaultValue: 'Looks like {{address}}', address: short(flags.lookalike) })}</Chip>}
          {!bad && flags.duplicate && <Chip tone="warning">{t('payroll.rows.duplicate', 'Duplicate')}</Chip>}
          {!bad && flags.isNew && !flags.lookalike && <Chip tone="accent">{t('payroll.rows.new', 'New')}</Chip>}
          {row.name && <span className="tabular text-ds-text-secondary">{short(row.address)}</span>}
        </span>
      )}
      after={(
        <span className="flex items-center gap-1">
          <Text weight="2" className={cn('tabular whitespace-nowrap', row.units === null ? 'text-ds-danger' : 'text-ds-text')}>
            {row.units !== null ? new Intl.NumberFormat(lng, { maximumFractionDigits: 6 }).format(unitsToNumber(row.units)) : (row.amountText || '—')}
          </Text>
          <IconButton mode="plain" size="s" className="!size-11" aria-label={t('payroll.rows.remove', 'Remove')} onClick={onRemove} data-testid="batch-row-remove">
            <X className="size-4 text-ds-text-secondary" aria-hidden />
          </IconButton>
        </span>
      )}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('[data-testid=batch-row-remove]'))
          return
        hapticImpact('light')
        onEdit()
      }}
      className="cursor-pointer"
    >
      <span className={cn('block truncate', !row.name && 'tabular')}>{row.name ?? short(row.address)}</span>
    </Cell>
  )
}

function RowEditor({ row, onClose, onSave, t }: { row: Row | null, onClose: () => void, onSave: (row: Row) => void, t: TFunction }) {
  const [draft, setDraft] = useState<Row | null>(row)
  useEffect(() => setDraft(row), [row])
  const d = draft ?? row
  const checked = d ? validateRow(d) : null
  const addressError = checked?.errors.find(e => e.startsWith('address_'))
  const amountError = checked?.errors.find(e => e.startsWith('amount_'))
  const touched = !!d && (!!d.address || !!d.amountText)
  return (
    <FloatingSheet
      open={!!row}
      onOpenChange={o => !o && onClose()}
      title={row?.line ? t('payroll.edit.titleLine', { defaultValue: 'Line {{n}}', n: row.line }) : t('payroll.edit.title', 'Recipient')}
      actions={{ primary: { label: t('payroll.edit.save', 'Save'), disabled: !d || !touched, onClick: () => d && onSave(d) } }}
    >
      {d && (
        <div className="flex flex-col gap-3 px-4 pb-2">
          <div className="flex flex-col gap-3">
            <TextField
              data-testid="batch-edit-address"
              label={t('payroll.edit.address', 'TRON address')}
              error={touched && addressError ? rowErrorText(addressError, t) : undefined}
              value={d.address}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              onChange={e => setDraft({ ...d, address: e.target.value.trim() })}
            />
            <TextField
              data-testid="batch-edit-amount"
              label={t('payroll.edit.amount', 'Amount, USDT')}
              inputMode="decimal"
              error={touched && amountError ? rowErrorText(amountError, t) : undefined}
              value={d.amountText}
              onChange={e => setDraft({ ...d, amountText: e.target.value })}
            />
            <TextField
              label={t('payroll.edit.name', 'Name (optional)')}
              maxLength={NAME_MAX}
              value={d.name ?? ''}
              onChange={e => setDraft({ ...d, name: e.target.value || undefined })}
            />
          </div>
        </div>
      )}
    </FloatingSheet>
  )
}
