#!/usr/bin/env node
/**
 * check-kit: forces screens to use the TGUI kit (owner rule, docs/design/TGUI-FIRST.md).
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
 * A real exception needs a comment on the line above: `// kit-exception: <reason>` (JSX: {/* kit-exception: <reason> *\/}).
 * Exempt: src/shared/** (the kit wrappers live there), src/dev/**, illustrations, tests, stories.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, resolve, sep } from 'node:path'
import process from 'node:process'

const root = process.cwd()
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')

const SCREEN = /(^|\/)src\/(pages|widgets)\/|(^|\/)src\/(features|entities)\/[^/]+\/(.*\/)?ui\//
const EXEMPT = /(^|\/)src\/(shared|dev|kernel)\/|illustrations|\.(test|spec|stories)\.tsx$|\(dev\)/
const BANNED_TAGS = new Set(['button', 'input', 'textarea', 'select', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'label', 'hr', 'table'])
const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white'
const BAD_CLASS = new RegExp(String.raw`(^|:)(text-(xs|sm|base|lg|[2-9]?xl)|text-\[|leading-\[|tracking-\[|font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|(text|bg|border|fill|stroke|ring|from|to|via)-(${PALETTE})(-\d{2,3})?(\/\d+)?|(text|bg|border|fill|stroke)-\[#)`)
const OTHER_KITS = /^(@mui\/|antd|@chakra-ui\/|@radix-ui\/|@headlessui\/|@mantine\/|@base-ui|@nextui|daisyui|@shadcn)/

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (name === 'node_modules') continue
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.tsx')) out.push(p)
  }
  return out
}

const args = process.argv.slice(2)
const files = (args.length ? args.map(f => resolve(f)) : walk(join(root, 'src'), []))
  .map(f => relative(root, f).split(sep).join('/'))
  .filter(f => f.endsWith('.tsx') && SCREEN.test(f) && !EXEMPT.test(f))

const violations = []
for (const file of files) {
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
  const checkClassString = (node, value) => {
    for (const cls of value.split(/\s+/).filter(Boolean)) {
      if (BAD_CLASS.test(cls)) report(node, 'ad-hoc-style', `class "${cls}": use TGUI Typography / theme vars`)
    }
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && OTHER_KITS.test(node.moduleSpecifier.text))
      report(node, 'other-kit', `import "${node.moduleSpecifier.text}": use @telegram-apps/telegram-ui`)
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf)
      if (BANNED_TAGS.has(tag)) report(node, 'raw-tag', `<${tag}>: use the TGUI component (Button/Input/Typography/List/Cell...)`)
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || !attr.initializer) continue
        const name = attr.name.getText(sf)
        if (name === 'className') {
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

if (violations.length) {
  console.error(`check-kit: ${violations.length} violation(s). Use the TGUI kit (docs/design/TGUI-FIRST.md); a justified exception needs "// kit-exception: <reason>".`)
  for (const v of violations) console.error(`  ${v}`)
  process.exit(1)
}
console.log(`check-kit: OK (${files.length} screen file(s))`)
