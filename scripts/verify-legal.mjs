import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { legalConfig } from '../server/legal.mjs'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const TEXT_EXTENSIONS = new Set(['.md', '.html', '.htm', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.csv', '.txt', '.yml', '.yaml'])
const LEGAL_BLOCK_FILES = ['public/privacypolicy.html', 'public/terms.html']

const EXPLICIT_PLACEHOLDER_PATTERNS = [
  /\bTODO\b/i,
  /\bTBD\b/i,
  /example company/i,
  /example corp/i,
  /your company/i,
  /company name/i,
  /operator name/i,
  /changeme/i,
  /change me/i,
  /replace me/i,
  /\b(LEGAL_NAME|LEGAL_ADDRESS|SUPPORT_EMAIL)\s*[:=]\s*["']?\s*["']?\s*$/,
]
const PLACEHOLDER_ENTITY_PATTERN = /(?:placeholder|sample|dummy)\s+(?:operator|company|entity|legal\s+name|legal\s+entity|address|email|contact)|(?:operator|company|entity|legal\s+name|legal\s+entity|address|email|contact)\s+(?:is\s+)?(?:a\s+)?placeholder/i

function walk(directory) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...walk(fullPath))
    else if (entry.isFile() && TEXT_EXTENSIONS.has(entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase())) files.push(fullPath)
  }
  return files
}

function targetFiles(root) {
  const files = []
  const privacy = join(root, 'PRIVACY.md')
  if (existsSync(privacy) && statSync(privacy).isFile()) files.push(privacy)
  for (const dir of ['public', 'src', 'docs/store']) {
    const fullPath = join(root, dir)
    if (existsSync(fullPath) && statSync(fullPath).isDirectory()) files.push(...walk(fullPath))
  }
  return files
}

/** Find placeholder operator/entity text in PRIVACY.md, public/, src/ and docs/store. */
export function scanPlaceholderText(root = ROOT) {
  const issues = []
  for (const file of targetFiles(root)) {
    const rel = relative(root, file).replace(/\\/g, '/')
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((line, index) => {
      let flagged = EXPLICIT_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(line))
      if (!flagged && !/\bplaceholder\s*[=:(]/i.test(line) && !/placeholderIdentifier/i.test(line) && PLACEHOLDER_ENTITY_PATTERN.test(line)) flagged = true
      if (flagged) issues.push(`${rel}:${index + 1}: placeholder operator text: ${line.trim().slice(0, 160)}`)
    })
  }
  return issues
}

function checkLegalBlocks(root) {
  const issues = []
  for (const rel of LEGAL_BLOCK_FILES) {
    const file = join(root, rel)
    if (!existsSync(file)) {
      issues.push(`${rel}: missing legal contact template`)
      continue
    }
    const text = readFileSync(file, 'utf8')
    const match = text.match(/<!--LEGAL-->([\s\S]*?)<!--\/LEGAL-->/)
    if (!match) {
      issues.push(`${rel}: missing <!--LEGAL-->...<!--/LEGAL--> block`)
      continue
    }
    if (match[1].trim()) issues.push(`${rel}: operator details are hardcoded inside the LEGAL block; render them from LEGAL_NAME, LEGAL_ADDRESS and SUPPORT_EMAIL instead`)
  }
  return issues
}

export function verifyLegal({ env = process.env, root = ROOT } = {}) {
  const details = legalConfig(env)
  const issues = []
  if (details.missing.length) issues.push(`Missing required operator env: ${details.missing.join(', ')}`)
  if (details.placeholders.length) issues.push(`Placeholder or invalid operator env: ${details.placeholders.join(', ')}`)
  issues.push(...scanPlaceholderText(root))
  issues.push(...checkLegalBlocks(root))
  return { ok: issues.length === 0, issues, details }
}

function main() {
  const result = verifyLegal()
  if (!result.ok) {
    for (const issue of result.issues) console.error(`verify:legal FAILED: ${issue}`)
    process.exitCode = 1
    return
  }
  console.log('verify:legal OK: LEGAL_NAME, LEGAL_ADDRESS and SUPPORT_EMAIL are configured and no placeholder operator text was found.')
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) main()
