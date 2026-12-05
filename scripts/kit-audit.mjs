#!/usr/bin/env node
/**
 * kit-audit: where do form controls, surfaces, rows, buttons and chips come from?
 *
 * Usage: node scripts/kit-audit.mjs [--md] [--json]
 *   (default) prints a summary; --md prints the markdown tables used in docs/design/system/KIT-AUDIT.md.
 *
 * Every JSX element in src/** /*.tsx (tests, stories and src/dev excluded) is classified by
 * category (input, textarea, select, search, otp/pin, amount, card/surface, list row, button,
 * chip) and by source:
 *   - tgui:        rendered straight from @telegram-apps/telegram-ui
 *   - shared:      a wrapper from src/shared/ui (form/, walt/, sheets, keypad, surface...)
 *   - legacy:      a shadcn-era wrapper from src/shared/ui (input, textarea, button, card, select, input-otp)
 *   - local:       a feature-local wrapper (./kit, ../ui/...)
 *   - hand-rolled: raw DOM controls (input/textarea/select/button), a TGUI Tappable styled into a
 *                  pill/circle, or a div/section painted as a card (rounded + surface colour)
 * Files inside src/shared/ui are the kit itself: their raw and TGUI elements are reported as `kit-internal`.
 * It also lists every CSS selector that targets a hashed TGUI class (.tgui-<hash>).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, sep } from 'node:path'
import process from 'node:process'

const root = process.cwd()
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')

const SKIP = /\.(test|spec|stories)\.tsx$|(^|\/)src\/dev\/|\(dev\)|__tests__/
const KIT = /(^|\/)src\/shared\/ui\//

const TGUI = {
  Input: 'input', Textarea: 'textarea', Select: 'select', Multiselect: 'select', PinInput: 'otp/pin',
  Card: 'card/surface', Section: 'card/surface', Banner: 'card/surface',
  Cell: 'list row', ButtonCell: 'list row', Navigation: 'list row', Accordion: 'list row',
  Button: 'button', IconButton: 'button', InlineButtons: 'button', Chip: 'chip', SegmentedControl: 'chip',
}
const SHARED = {
  TextField: 'input', AddressField: 'input', TextArea: 'textarea', SearchField: 'search', AmountInput: 'amount',
  Keypad: 'otp/pin', PinDots: 'otp/pin', AmountDisplay: 'amount', SwapField: 'amount', SwapAmountDisplay: 'amount',
  InsetSection: 'card/surface', HeroBlock: 'card/surface', Surface: 'card/surface', FloatingSheet: 'card/surface',
  NavCell: 'list row', KeyValueCell: 'list row', NumberedCell: 'list row', LinkItem: 'list row', ActionItem: 'list row', SwitchItem: 'list row',
  ActionPill: 'button', ActionRound: 'button', RoundAction: 'button', StepActions: 'button', BottomActions: 'button',
  CopyToClipboardButton: 'button', QrScannerButton: 'button', FilterChips: 'chip',
}
const LEGACY_FILES = /^@\/shared\/ui\/(input|textarea|button|card|select|input-otp|checkbox)$/
const LEGACY = {
  Input: 'input', Textarea: 'textarea', Select: 'select', InputOTP: 'otp/pin', Button: 'button', Card: 'card/surface',
}
const RAW = { input: 'input', textarea: 'textarea', select: 'select', button: 'button' }
const SURFACE_BG = /^!?(bg-(ds-surface|ds-bg|tg-section|tg-bg|white|card|ds-card|ds-success-bg|ds-danger-bg)|walt-card)$/

function walk(dir, out, ext) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (name === 'node_modules') continue
    if (statSync(p).isDirectory()) walk(p, out, ext)
    else if (ext.some(e => p.endsWith(e))) out.push(p)
  }
  return out
}

const rel = f => relative(root, f).split(sep).join('/')
const files = walk(join(root, 'src'), [], ['.tsx']).map(rel).filter(f => !SKIP.test(f))
const items = []

for (const file of files) {
  const text = readFileSync(join(root, file), 'utf8')
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const from = new Map() // local name -> { module, imported }
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue
    const mod = st.moduleSpecifier.text
    const nb = st.importClause?.namedBindings
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) from.set(el.name.text, { mod, imported: (el.propertyName ?? el.name).text })
    if (st.importClause?.name) from.set(st.importClause.name.text, { mod, imported: 'default' })
  }
  const inKit = KIT.test(file)
  const add = (node, category, source, what) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    items.push({ file, line, category, source: inKit && (source === 'hand-rolled' || source === 'tgui') ? 'kit-internal' : source, what })
  }
  const classes = (node) => {
    const out = []
    let style = ''
    for (const a of node.attributes.properties) {
      if (!ts.isJsxAttribute(a) || !a.initializer) continue
      const n = a.name.getText(sf)
      if (n === 'className') {
        const scan = (x) => {
          if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) out.push(...x.text.split(/\s+/))
          else if (ts.isTemplateExpression(x)) { out.push(...x.head.text.split(/\s+/)); x.templateSpans.forEach(s => out.push(...s.literal.text.split(/\s+/))) }
          ts.forEachChild(x, scan)
        }
        scan(a.initializer)
      }
      if (n === 'style') style = a.initializer.getText(sf)
    }
    return { cls: out.filter(Boolean), style }
  }
  const attr = (node, name) => {
    const a = node.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(sf) === name)
    return a && a.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : a ? true : undefined
  }
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf)
      const base = tag.split('.')[0]
      const imp = from.get(base)
      if (RAW[tag]) {
        let cat = RAW[tag]
        if (tag === 'input' && attr(node, 'type') === 'search') cat = 'search'
        else if (tag === 'input' && /decimal|numeric/.test(String(attr(node, 'inputMode')))) cat = 'amount'
        else if (tag === 'input' && ['checkbox', 'radio', 'file', 'hidden'].includes(String(attr(node, 'type')))) cat = null
        if (cat) add(node, cat, 'hand-rolled', `<${tag}>`)
      }
      else if (imp && imp.mod === '@telegram-apps/telegram-ui') {
        if (imp.imported === 'Tappable') {
          const { cls, style } = classes(node)
          const shaped = cls.some(c => /^!?rounded-(full|pill)$/.test(c))
          const painted = cls.some(c => /^!?bg-|^gl-pill|^glass/.test(c)) || /background/.test(style) || /GLASS/.test(style)
          if (shaped && painted) add(node, 'button', 'hand-rolled', '<Tappable> painted as a pill/circle')
        }
        else if (TGUI[imp.imported]) {
          add(node, TGUI[imp.imported], 'tgui', `<${tag}>`)
        }
      }
      else if (imp && LEGACY_FILES.test(imp.mod) && LEGACY[imp.imported]) {
        add(node, LEGACY[imp.imported], 'legacy', `<${tag}> from ${imp.mod}`)
      }
      else if (imp && imp.mod.startsWith('@/shared/ui') && SHARED[imp.imported]) {
        add(node, SHARED[imp.imported], 'shared', `<${tag}>`)
      }
      else if (imp && imp.mod.startsWith('.') && SHARED[imp.imported] && !inKit) {
        add(node, SHARED[imp.imported], 'local', `<${tag}> from ${imp.mod}`)
      }
      else if (['div', 'section', 'article', 'span', 'aside', 'header'].includes(tag)) {
        const { cls, style } = classes(node)
        const rounded = cls.some(c => /^!?rounded(-[tblr]{1,2})?-(?!none)/.test(c)) || /borderRadius/.test(style)
        const painted = cls.some(c => SURFACE_BG.test(c)) || /section_bg_color|--ds-surface/.test(style)
        // A round icon badge (rounded-full + a fixed size, or pinned on an avatar) is not a card.
        const badge = cls.some(c => /^!?rounded-full$/.test(c)) && cls.some(c => /^!?(size-|absolute$)/.test(c))
        if (cls.some(c => /^(walt-card|hl-card|walt-received)$/.test(c)))
          add(node, 'card/surface', 'shared', `<${tag} class="walt-card">`)
        else if (rounded && painted && !badge)
          add(node, 'card/surface', 'hand-rolled', `<${tag}> painted as a card`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}

// Hashed TGUI selectors in CSS.
const cssFiles = walk(join(root, 'src'), [], ['.css']).map(rel)
const hashed = []
for (const f of cssFiles) {
  readFileSync(join(root, f), 'utf8').split('\n').forEach((l, i) => {
    const code = l.replace(/\/\*.*?\*\//g, '')
    if (/^\s*\*/.test(l)) return
    const m = code.match(/\.tgui-[0-9a-f]{6,}/g)
    if (m) hashed.push({ file: f, line: i + 1, classes: [...new Set(m)], radius: /radius/.test(code) })
  })
}

const CATS = ['input', 'textarea', 'select', 'search', 'otp/pin', 'amount', 'card/surface', 'list row', 'button', 'chip']
const SOURCES = ['tgui', 'shared', 'local', 'legacy', 'hand-rolled', 'kit-internal']
const count = (c, s) => items.filter(i => i.category === c && i.source === s).length

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ items, hashed }, null, 2))
}
else if (process.argv.includes('--md')) {
  const out = []
  out.push(`| Category | ${SOURCES.join(' | ')} | Total |`, `|---|${SOURCES.map(() => '---:').join('|')}|---:|`)
  for (const c of CATS) out.push(`| ${c} | ${SOURCES.map(s => count(c, s)).join(' | ')} | ${items.filter(i => i.category === c).length} |`)
  out.push(`| **all** | ${SOURCES.map(s => items.filter(i => i.source === s).length).join(' | ')} | ${items.length} |`)
  out.push('', `Hashed TGUI selectors in CSS: ${hashed.length} line(s) in ${[...new Set(hashed.map(h => h.file))].join(', ') || 'none'}; ${hashed.filter(h => h.radius).length} of them set a radius.`, '')
  out.push('### Form controls (every occurrence)', '', '| Where | Category | Source | What |', '|---|---|---|---|')
  for (const i of items.filter(i => ['input', 'textarea', 'select', 'search', 'otp/pin', 'amount'].includes(i.category)))
    out.push(`| ${i.file}:${i.line} | ${i.category} | ${i.source} | ${i.what.replace(/\|/g, '\\|')} |`)
  out.push('', '### Hand-rolled and legacy surfaces, buttons and chips', '', '| Where | Category | Source | What |', '|---|---|---|---|')
  for (const i of items.filter(i => !['input', 'textarea', 'select', 'search', 'otp/pin', 'amount'].includes(i.category) && ['hand-rolled', 'legacy'].includes(i.source)))
    out.push(`| ${i.file}:${i.line} | ${i.category} | ${i.source} | ${i.what} |`)
  out.push('', '### Hashed TGUI selectors', '', '| Where | Radius? | Classes |', '|---|---|---|')
  for (const h of hashed) out.push(`| ${h.file}:${h.line} | ${h.radius ? 'yes' : ''} | ${h.classes.join(' ')} |`)
  console.log(out.join('\n'))
}
else {
  for (const c of CATS) console.log(c.padEnd(13), SOURCES.map(s => `${s}=${count(c, s)}`).join(' '))
  console.log('hashed CSS lines:', hashed.length, 'radius:', hashed.filter(h => h.radius).length, 'files:', [...new Set(hashed.map(h => h.file))].join(' '))
}
