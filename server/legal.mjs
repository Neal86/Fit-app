export const LEGAL_ENV_KEYS = ['LEGAL_NAME', 'LEGAL_ADDRESS', 'SUPPORT_EMAIL']

const PLACEHOLDER_PATTERNS = [
  /^\s*$/,
  /\b(todo|tbd|placeholder|changeme|change me|example company|example corp|example llc|your company|your-company|company name|operator name|replace me)\b/i,
  /example\.(com|org|net)\b/i,
  /@example\./i,
  /(^|\.)example\.(com|org|net)$/i,
  /(^|\.)localhost$/i,
  /^your[-_]?domain/i,
  /\bnot configured\b/i,
]

/** True when an operator value is empty or still an obvious placeholder. */
export function isPlaceholderLegalValue(value) {
  const text = String(value ?? '').trim()
  if (!text) return true
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(text))
}

/** Operator details rendered in the hosted terms and privacy policy. */
export function legalConfig(env = process.env) {
  const values = {
    name: String(env.LEGAL_NAME ?? '').trim(),
    address: String(env.LEGAL_ADDRESS ?? '').trim(),
    email: String(env.SUPPORT_EMAIL ?? '').trim(),
  }
  const missing = []
  const placeholders = []
  for (const [key, field] of [['LEGAL_NAME', 'name'], ['LEGAL_ADDRESS', 'address'], ['SUPPORT_EMAIL', 'email']]) {
    const value = values[field]
    if (!value) missing.push(key)
    else if (isPlaceholderLegalValue(value)) placeholders.push(key)
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) placeholders.push('SUPPORT_EMAIL')
  const uniquePlaceholders = [...new Set(placeholders)]
  return { ...values, missing, placeholders: uniquePlaceholders, ok: missing.length === 0 && uniquePlaceholders.length === 0 }
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

/** HTML for the <!--LEGAL--> block. Never invents missing operator details. */
export function renderLegalContact(env = process.env) {
  const details = legalConfig(env)
  if (!details.ok) return 'Operator details not configured'
  return [
    escapeHtml(details.name),
    escapeHtml(details.address),
    `<a href="mailto:${escapeHtml(details.email)}">${escapeHtml(details.email)}</a>`,
  ].join(' · ')
}
