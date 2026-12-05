#!/usr/bin/env node
/**
 * check-kit: forces screens to use the TGUI kit (owner rule, docs/design/system/TGUI-FIRST.md).
 *
 * Usage: node scripts/check-kit.mjs [files...]   (no args = every screen file under src)
 * Exit 1 when a violation is found. Prints `file:line  rule  snippet`.
 *
 * Screen code (src/pages, src/widgets, src/features/x/ui, src/entities/x/ui) must not:
 *   - render raw controls or text tags that TGUI provides (button, input, textarea, select,
 *     h1-h6, p, ul, ol, li, label, hr, table)
 *   - set ad-hoc typography or colours with Tailwind (text-sm/lg/xl.., text-[..], font-bold..,
 *     palette colours like text-blue-500, arbitrary hex like bg-[#123])
 *   - set fontSize / fontWeight / hex colours in style={{}}
 *   - import other UI kits (mui, antd, chakra, shadcn/radix, headlessui, mantine, @base-ui)
 * Glass rules (docs/design/system/GLASS-AND-LIFE.md G), reported as WARNINGS (errors with --strict):
 *   - no-custom-overlay: `fixed` + inset-0/bottom-0/inset-x-0, or `absolute inset-0` + `z-`,
 *     outside src/shared/ui/{sheet,walt} and widgets/tab-bar
 *   - no-legacy-sheet: @/shared/ui/(drawer|dialog|alert-dialog|card|button), vaul, or TGUI `Modal`
 *     imported by a screen: use FloatingSheet (shared/ui/floating-sheet) / TGUI Button / walt
 *   - no-bordered-rows: an element inside a .map() callback whose className has border/ring-/outline-
 *     (not focus-visible:) together with rounded: list rows go in one InsetSection, selection is a trailing check
 *   - radius-scale-only: rounded-(sm|md|lg|xl|2xl|3xl) or rounded-[Npx]: use rounded-badge/icon/tile/input/
 *     card/hero/sheet/pill (the --r-* scale) or rounded-full
 * Form rules (docs/design/system/KIT-AUDIT.md), ERRORS with no kit-exception escape:
 *   - form-controls-from-kit: a screen renders raw <input>/<textarea>/<select> or imports TGUI
 *     Input/Textarea/PinInput/Select/Multiselect (or the removed @/shared/ui/input|textarea|select):
 *     use TextField / TextArea / SearchField / AddressField / AmountInput from @/shared/ui/form
 *   - no-hashed-tgui: a `.tgui-<hash>` selector in any src/** CSS (or a string in TS) outside
 *     src/app/_styles/walt.css, the one TGUI theme file. Hashed classes change with every TGUI
 *     release; style our own stable class names instead.
 * Strict on new files: a screen file not listed in scripts/check-kit-baseline.txt (the files that
 * existed when the rules landed) gets the glass warnings as errors.
 * A real exception needs a comment on the line above: `// kit-exception: <reason>` (JSX: {/* kit-exception: <reason> *\/}).
 * Exempt: src/shared/** (the kit wrappers live there), src/dev/**, illustrations, tests, stories.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

// The package root, not the cwd: `node apps/miniapp/scripts/check-kit.mjs` from the repo root
// must scan the same tree as `pnpm --filter @gl-wallet/miniapp run lint`.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')

const SCREEN = /(^|\/)src\/(pages|widgets)\/|(^|\/)src\/(features|entities)\/[^/]+\/(.*\/)?ui\//
const EXEMPT = /(^|\/)src\/(shared|dev|kernel)\/|illustrations|\.(test|spec|stories)\.tsx$|\(dev\)/
const BANNED_TAGS = new Set(['button', 'input', 'textarea', 'select', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'label', 'hr', 'table'])
const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white'
const BAD_CLASS = new RegExp(String.raw`(^|:)(text-(xs|sm|base|lg|[2-9]?xl)|text-\[|leading-\[|tracking-\[|font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|(text|bg|border|fill|stroke|ring|from|to|via)-(${PALETTE})(-\d{2,3})?(\/\d+)?|(text|bg|border|fill|stroke)-\[#)`)
const STRICT = process.argv.includes('--strict')
const OVERLAY_OK = /(^|\/)src\/(shared\/ui\/(sheet|walt)|widgets\/tab-bar)\//
const LEGACY_SHEET = /^(@\/shared\/ui\/(drawer|dialog|alert-dialog|card|button)|vaul|@xelene\/vaul-with-scroll-fix)$/
const BAD_RADIUS = /(^|:)!?rounded(-[tblr]{1,2})?-(sm|md|lg|xl|2xl|3xl|\[\d+(\.\d+)?px\])$/
const FORM_TAGS = new Set(['input', 'textarea', 'select'])
const TGUI_FORM = new Set(['Input', 'Textarea', 'PinInput', 'Select', 'Multiselect'])
const LEGACY_FORM = /^@\/shared\/ui\/(input|textarea|select|input-otp)$/
const THEME_FILE = 'src/app/_styles/walt.css'
const HASHED = /\.?tgui-[0-9a-f]{12,}/
const OTHER_KITS = /^(@mui\/|antd|@chakra-ui\/|@radix-ui\/|@headlessui\/|@mantine\/|@base-ui|@nextui|daisyui|@shadcn)/

function walk(dir, out, ext = ['.tsx']) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (name === 'node_modules') continue
    if (statSync(p).isDirectory()) walk(p, out, ext)
    else if (ext.some(e => p.endsWith(e))) out.push(p)
  }
  return out
}

const args = process.argv.slice(2).filter(a => !a.startsWith('--'))
// A named file resolves against the cwd first, then against the package root, so the script
// works from either place.
const argPath = f => (existsSync(resolve(f)) ? resolve(f) : resolve(root, f))
const files = (args.length ? args.map(argPath) : walk(join(root, 'src'), []))
  .map(f => relative(root, f).split(sep).join('/'))
  .filter(f => f.endsWith('.tsx') && SCREEN.test(f) && !EXEMPT.test(f))
// Silently scanning nothing would be a guard that passes because it never looked: say so.
if (args.length && !files.length) {
  console.error(`check-kit: none of ${args.join(', ')} is a screen file to check (screen: src/pages, src/widgets, src/{features,entities}/*/ui).`)
  process.exit(1)
}

const baselinePath = join(root, 'scripts/check-kit-baseline.txt')
const baseline = new Set(existsSync(baselinePath) ? readFileSync(baselinePath, 'utf8').split('\n').map(l => l.trim()).filter(Boolean) : [])
if (process.argv.includes('--write-baseline')) {
  writeFileSync(baselinePath, `${files.join('\n')}\n`)
  console.log(`check-kit: baseline written (${files.length} screen files)`)
  process.exit(0)
}

// A baseline entry whose file is gone means a rename slipped through: the replacement then
// counts as "new" and gets the strict glass rules, invisibly. Say so instead.
const present = new Set(files)
const staleBaseline = [...baseline].filter(f => !present.has(f))
if (staleBaseline.length && !args.length) {
  console.error(`check-kit: ${staleBaseline.length} baseline entry(ies) name a missing screen file. Re-run with --write-baseline.`)
  for (const f of staleBaseline) console.error(`  ${f}`)
  process.exit(1)
}

const violations = []
const warnings = []
for (const file of files) {
  const isNew = baseline.size > 0 && !baseline.has(file)
  const text = readFileSync(join(root, file), 'utf8')
  const lines = text.split('\n')
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const excepted = (node) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
    return [line, line - 1, line - 2].some(l => l >= 0 && /kit-exception:\s*\S/.test(lines[l] ?? ''))
  }
  const report = (node, rule, detail) => {
    if (excepted(node)) return
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    violations.push(`${file}:${line}  ${rule}  ${detail}`)
  }
  const warn = (node, rule, detail) => {
    if (excepted(node)) return
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    if (isNew) violations.push(`${file}:${line}  ${rule}  ${detail} (new file: strict)`)
    else warnings.push(`${file}:${line}  ${rule}  ${detail}`)
  }
  // No kit-exception escape: every form control comes from @/shared/ui/form.
  const hard = (node, rule, detail) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    violations.push(`${file}:${line}  ${rule}  ${detail}`)
  }
  const checkClassString = (node, value) => {
    for (const cls of value.split(/\s+/).filter(Boolean)) {
      if (BAD_CLASS.test(cls)) report(node, 'ad-hoc-style', `class "${cls}": use TGUI Typography / theme vars`)
      if (BAD_RADIUS.test(cls)) warn(node, 'radius-scale-only', `class "${cls}": use rounded-badge/icon/tile/input/card/hero/sheet/pill (--r-*)`)
    }
  }
  const classText = (attr) => {
    const parts = []
    const scan = (n) => {
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) parts.push(n.text)
      else if (ts.isTemplateExpression(n)) { parts.push(n.head.text); n.templateSpans.forEach(sp => parts.push(sp.literal.text)) }
      ts.forEachChild(n, scan)
    }
    scan(attr.initializer)
    return parts.join(' ').split(/\s+/).filter(Boolean)
  }
  const insideMap = (node) => {
    for (let n = node.parent; n; n = n.parent) {
      if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isCallExpression(n.parent)
        && ts.isPropertyAccessExpression(n.parent.expression) && n.parent.expression.name.text === 'map')
        return true
    }
    return false
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && OTHER_KITS.test(node.moduleSpecifier.text))
      report(node, 'other-kit', `import "${node.moduleSpecifier.text}": use @telegram-apps/telegram-ui`)
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const from = node.moduleSpecifier.text
      if (LEGACY_SHEET.test(from))
        warn(node, 'no-legacy-sheet', `import "${from}": use FloatingSheet (@/shared/ui/floating-sheet), TGUI Button or walt/*`)
      const named = node.importClause?.namedBindings
      if (LEGACY_FORM.test(from))
        hard(node, 'form-controls-from-kit', `import "${from}": use TextField / TextArea / SearchField / AddressField from @/shared/ui/form`)
      if (from === '@telegram-apps/telegram-ui' && named && ts.isNamedImports(named)) {
        for (const e of named.elements) {
          const imported = (e.propertyName ?? e.name).text
          if (TGUI_FORM.has(imported))
            hard(e, 'form-controls-from-kit', `TGUI ${imported}: use TextField / TextArea / SearchField / AddressField from @/shared/ui/form`)
        }
      }
      if (from === '@telegram-apps/telegram-ui' && named && ts.isNamedImports(named) && named.elements.some(e => e.name.text === 'Modal'))
        warn(node, 'no-legacy-sheet', 'TGUI Modal: use FloatingSheet (@/shared/ui/floating-sheet)')
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf)
      if (FORM_TAGS.has(tag)) hard(node, 'form-controls-from-kit', `<${tag}>: use TextField / TextArea / SearchField / AddressField / AmountInput from @/shared/ui/form`)
      else if (BANNED_TAGS.has(tag)) report(node, 'raw-tag', `<${tag}>: use the TGUI component (Button/Input/Typography/List/Cell...)`)
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || !attr.initializer) continue
        const name = attr.name.getText(sf)
        if (name === 'className') {
          const cls = classText(attr)
          const has = re => cls.some(c => re.test(c))
          if (!OVERLAY_OK.test(file) && ((has(/^fixed$/) && has(/^(inset-0|bottom-0|inset-x-0)$/)) || (has(/^absolute$/) && has(/^inset-0$/) && has(/^-?z-/))))
            warn(attr, 'no-custom-overlay', 'a custom fixed/absolute overlay: use FloatingSheet, a TGUI Snackbar or BottomActions (shared/ui)')
          if (insideMap(node) && has(/^rounded/) && has(/^(?!focus-visible:)(\w+:)*!?(border(-\w+)?|ring-\S+|ring|outline-\S+)$/) && !has(/^border-0$/))
            warn(attr, 'no-bordered-rows', 'a bordered/ringed rounded row in a list: rows go in one InsetSection; show selection with a trailing check')
          // Every string literal inside className={...} (cn(), clsx(), templates).
          const scan = (n) => {
            if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) checkClassString(n, n.text)
            else if (ts.isTemplateExpression(n)) { checkClassString(n, n.head.text); n.templateSpans.forEach(s => checkClassString(s, s.literal.text)) }
            ts.forEachChild(n, scan)
          }
          scan(attr.initializer)
        }
        if (name === 'style') {
          const src = attr.initializer.getText(sf)
          if (/fontSize|fontWeight|fontFamily/.test(src)) report(attr, 'ad-hoc-style', 'style font*: use TGUI Typography')
          if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(src)) report(attr, 'ad-hoc-style', 'style colour literal: use --tg-theme-* / --tgui--* vars')
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}

// no-hashed-tgui: every CSS file and TS/TSX string under src, except the theme file.
const hashedScope = args.length ? args.map(f => resolve(f)).filter(f => /\.(css|tsx?)$/.test(f)) : walk(join(root, 'src'), [], ['.css', '.ts', '.tsx'])
for (const f of hashedScope.map(f => relative(root, f).split(sep).join('/'))) {
  if (!f.startsWith('src/') || f === THEME_FILE || /\.(test|spec)\.tsx?$/.test(f)) continue
  readFileSync(join(root, f), 'utf8').split('\n').forEach((l, i) => {
    const code = f.endsWith('.css') ? l.replace(/\/\*.*?\*\//g, '') : l
    if (f.endsWith('.css') && /^\s*\*/.test(l)) return
    if (HASHED.test(code)) violations.push(`${f}:${i + 1}  no-hashed-tgui  "${code.match(HASHED)[0]}": hashed TGUI classes only in ${THEME_FILE}; style a stable class name`)
  })
}

if (warnings.length) {
  const by = {}
  for (const w of warnings) { const r = w.split(/\s{2,}/)[1]; by[r] = (by[r] ?? 0) + 1 }
  console.error(`check-kit: ${warnings.length} glass warning(s) (${Object.entries(by).map(([r, n]) => `${r} ${n}`).join(', ')}).${STRICT ? '' : ' Pass --strict to fail on them.'}`)
  for (const w of warnings) console.error(`  ${w}`)
  if (STRICT) violations.push(...warnings.map(w => `(strict) ${w}`))
}
// Ratchet mode (CI): `--max=N` allows the current debt but fails any regression. Lower N as
// files are cleaned; the goal is `--max=0`. Without the flag, any violation fails.
const maxArg = process.argv.slice(2).find(a => a.startsWith('--max='))
if (violations.length) {
  const max = maxArg ? Number(maxArg.slice('--max='.length)) : 0
  const over = Number.isFinite(max) && violations.length <= max
  console.error(`check-kit: ${violations.length} violation(s)${maxArg ? ` (ratchet max ${max})` : ''}. Use the TGUI kit (docs/design/system/TGUI-FIRST.md); a justified exception needs "// kit-exception: <reason>".`)
  if (over) {
    console.error(`check-kit: within the ratchet (${violations.length}/${max}). Lower --max as files are cleaned.`)
    process.exit(0)
  }
  if (maxArg) console.error(`check-kit: ${violations.length - max} over the ratchet max ${max}: do not add new violations.`)
  for (const v of violations) console.error(`  ${v}`)
  process.exit(1)
}
console.log(`check-kit: OK (${files.length} screen file(s))`)
