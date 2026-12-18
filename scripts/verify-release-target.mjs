import { readdir, readFile, stat } from 'node:fs/promises'
import { isIP } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PLACEHOLDER_HOST_PATTERNS = [
  /(^|\.)example\.(com|org|net)$/i,
  /(^|\.)example$/i,
  /(^|\.)invalid$/i,
  /(^|\.)test$/i,
  /(^|\.)localhost$/i,
  /(^|\.)local$/i,
  /placeholder/i,
  /your[-_]?domain/i,
  /your[-_]?host/i,
  /changeme/i,
  /change[-_]?me/i,
  /replace[-_]?me/i,
  /(^|\.)todo($|\.)/i,
  /(^|\.)tbd($|\.)/i,
  /^domain\./i,
  /^www\.example/i,
]

const RESERVED_TLDS = new Set(['example', 'invalid', 'localhost', 'local', 'test'])

/** Validate VITE_API_BASE and return the normalized https origin. */
export function validateApiBase(raw) {
  const value = String(raw ?? '').trim()
  if (!value) throw new Error('VITE_API_BASE is required (for example https://okifit.okimonkey.com).')
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error(`VITE_API_BASE is not a valid URL: ${value}`)
  }
  if (url.protocol !== 'https:') throw new Error(`VITE_API_BASE must use https:// (got ${url.protocol})`)
  if (url.username || url.password) throw new Error('VITE_API_BASE must not contain credentials.')
  if (url.search || url.hash) throw new Error('VITE_API_BASE must not contain a query string or fragment.')
  if (url.pathname !== '/') throw new Error(`VITE_API_BASE must be an origin only, without a path (got ${url.pathname}).`)
  const schemeEnd = value.indexOf('://')
  if (schemeEnd >= 0 && value.indexOf('/', schemeEnd + 3) !== -1) throw new Error('VITE_API_BASE must not have a trailing slash or path.')
  const host = url.hostname.toLowerCase()
  if (!host) throw new Error('VITE_API_BASE must include a hostname.')
  if (host.startsWith('[') || isIP(host) || isIP(host.replace(/^\[|\]$/g, ''))) throw new Error('VITE_API_BASE must use a hostname, not an IP address.')
  if (host === 'localhost' || host.endsWith('.localhost')) throw new Error('VITE_API_BASE must not use localhost.')
  if (host.endsWith('.local')) throw new Error('VITE_API_BASE must not use a .local hostname.')
  if (PLACEHOLDER_HOST_PATTERNS.some((pattern) => pattern.test(host))) throw new Error(`VITE_API_BASE host looks like a placeholder: ${host}`)
  const labels = host.split('.')
  if (labels.length < 2) throw new Error(`VITE_API_BASE host must be a real public hostname: ${host}`)
  if (labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) throw new Error(`VITE_API_BASE host is not a valid hostname: ${host}`)
  const tld = labels[labels.length - 1]
  if (RESERVED_TLDS.has(tld)) throw new Error(`VITE_API_BASE host uses a reserved/placeholder TLD: ${host}`)
  if (/^\d+$/.test(tld)) throw new Error('VITE_API_BASE must use a hostname, not an IP address.')
  return url.origin
}

export function parseAllowedHosts(raw) {
  return String(raw ?? '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean)
}

/** Enforce ALLOWED_API_HOSTS when it is configured as a non-empty comma list. */
export function validateAllowedHost(host, allowedRaw) {
  const allowed = parseAllowedHosts(allowedRaw)
  if (!allowed.length) return
  const normalized = String(host ?? '').trim().toLowerCase()
  if (!allowed.includes(normalized)) throw new Error(`VITE_API_BASE host ${normalized} is not in ALLOWED_API_HOSTS (${allowed.join(', ')}).`)
}

async function collectJsFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const fullPath = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...await collectJsFiles(fullPath))
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.js')) files.push(fullPath)
  }
  return files
}

/** Confirm compiled JS under dist contains the exact API origin. */
export async function verifyDistContainsOrigin(distDir, origin) {
  let info
  try {
    info = await stat(distDir)
  } catch {
    throw new Error(`dist directory not found at ${distDir}; run npm run build with VITE_API_BASE set first.`)
  }
  if (!info.isDirectory()) throw new Error(`dist path is not a directory: ${distDir}`)
  const files = await collectJsFiles(distDir)
  if (!files.length) throw new Error(`No compiled JS files found under ${distDir}.`)
  const needle = Buffer.from(origin, 'utf8')
  const matches = []
  for (const file of files) {
    const content = await readFile(file)
    if (content.includes(needle)) matches.push(file)
  }
  if (!matches.length) throw new Error(`Compiled JS under ${distDir} does not contain the API origin ${origin}.`)
  return matches
}

export async function verifyReleaseTarget({ env = process.env, distDir = resolve(process.cwd(), 'dist') } = {}) {
  const origin = validateApiBase(env.VITE_API_BASE)
  const host = new URL(origin).hostname.toLowerCase()
  validateAllowedHost(host, env.ALLOWED_API_HOSTS)
  const matches = await verifyDistContainsOrigin(distDir, origin)
  return { origin, host, matches }
}

async function main() {
  const args = process.argv.slice(2)
  let distDir = resolve(process.cwd(), 'dist')
  const distIndex = args.indexOf('--dist')
  if (distIndex >= 0) {
    if (!args[distIndex + 1]) throw new Error('--dist requires a directory argument.')
    distDir = resolve(process.cwd(), args[distIndex + 1])
  }
  const result = await verifyReleaseTarget({ env: process.env, distDir })
  console.log(`verify:target OK: ${result.origin} (host ${result.host}) found in ${result.matches.length} compiled JS file(s).`)
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  main().catch((error) => {
    console.error(`verify:target FAILED: ${error.message}`)
    process.exitCode = 1
  })
}
