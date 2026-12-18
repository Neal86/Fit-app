import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { validateApiBase, validateAllowedHost, verifyDistContainsOrigin, verifyReleaseTarget } from '../scripts/verify-release-target.mjs'
import { legalConfig, renderLegalContact } from './legal.mjs'
import { verifyLegal } from '../scripts/verify-legal.mjs'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))

function findPython() {
  const candidates = process.env.PYTHON ? [process.env.PYTHON] : (process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'])
  for (const candidate of candidates) {
    const result = spawnSync(candidate, ['--version'], { encoding: 'utf8' })
    if (result.status === 0) return candidate
  }
  return candidates[0]
}

const PYTHON = findPython()

function buildAab(file, entries) {
  const script = [
    'import sys, zipfile',
    'path = sys.argv[1]',
    'with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:',
    '    for item in sys.argv[2:]:',
    '        name, _, content = item.partition("=")',
    '        archive.writestr(name, content)',
  ].join('\n')
  const args = ['-c', script, file, ...entries.map(([name, content]) => `${name}=${content}`)]
  const result = spawnSync(PYTHON, args, { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
}

function runVerifyAab(args) {
  return spawnSync(PYTHON, [join(ROOT, 'scripts', 'verify-aab.py'), ...args], { encoding: 'utf8' })
}

test('verify-release-target accepts only real https origins', () => {
  assert.equal(validateApiBase('https://okifit.okimonkey.com'), 'https://okifit.okimonkey.com')
  const badValues = [
    '',
    'http://okifit.okimonkey.com',
    'https://localhost',
    'https://127.0.0.1',
    'https://[::1]',
    'https://api.local',
    'https://example.com',
    'https://api.example.org',
    'https://your-domain.com',
    'https://placeholder.okimonkey.com',
    'https://okifit.okimonkey.com/',
    'https://okifit.okimonkey.com/api',
    'https://user:pass@okifit.okimonkey.com',
    'https://okifit.okimonkey.com?x=1',
    'https://okifit.okimonkey.com#x',
    'https://foo.test',
    'https://foo.invalid',
    'https://singlelabel',
  ]
  for (const value of badValues) {
    assert.throws(() => validateApiBase(value), /VITE_API_BASE/, value)
  }
})

test('verify-release-target enforces ALLOWED_API_HOSTS when configured', () => {
  assert.doesNotThrow(() => validateAllowedHost('okifit.okimonkey.com', ''))
  assert.doesNotThrow(() => validateAllowedHost('okifit.okimonkey.com', 'okifit.okimonkey.com, other.okimonkey.com'))
  assert.doesNotThrow(() => validateAllowedHost('OKIFIT.OKIMONKEY.COM', ' okifit.okimonkey.com '))
  assert.throws(() => validateAllowedHost('evil.example.net', 'okifit.okimonkey.com'), /ALLOWED_API_HOSTS/)
})

test('verify-release-target checks compiled JS under dist', async () => {
  const dir = mkdtempSync(join(ROOT, '.tmp-release-verify-'))
  try {
    const dist = join(dir, 'dist')
    mkdirSync(join(dist, 'assets'), { recursive: true })
    writeFileSync(join(dist, 'assets', 'index-abc.js'), 'const API="https://okifit.okimonkey.com";')
    const matches = await verifyDistContainsOrigin(dist, 'https://okifit.okimonkey.com')
    assert.equal(matches.length, 1)
    await assert.rejects(() => verifyDistContainsOrigin(dist, 'https://other.okimonkey.com'), /does not contain/)
    await assert.rejects(() => verifyDistContainsOrigin(join(dir, 'missing'), 'https://okifit.okimonkey.com'), /not found/)

    const result = await verifyReleaseTarget({
      env: { VITE_API_BASE: 'https://okifit.okimonkey.com', ALLOWED_API_HOSTS: 'okifit.okimonkey.com' },
      distDir: dist,
    })
    assert.equal(result.origin, 'https://okifit.okimonkey.com')
    assert.equal(result.host, 'okifit.okimonkey.com')
    await assert.rejects(() => verifyReleaseTarget({
      env: { VITE_API_BASE: 'https://okifit.okimonkey.com', ALLOWED_API_HOSTS: 'other.okimonkey.com' },
      distDir: dist,
    }), /ALLOWED_API_HOSTS/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('verify-release-target CLI exits non-zero with a clear message', () => {
  const result = spawnSync(process.execPath, [join(ROOT, 'scripts', 'verify-release-target.mjs')], {
    cwd: ROOT,
    env: { ...process.env, VITE_API_BASE: 'http://localhost:3000', ALLOWED_API_HOSTS: '' },
    encoding: 'utf8',
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /verify:target FAILED/)
})

test('verify-aab.py verifies fixture AAB digest, entries, JS origin and signature state', () => {
  const dir = mkdtempSync(join(ROOT, '.tmp-release-verify-'))
  try {
    const baseEntries = [
      ['base/manifest/AndroidManifest.xml', '<manifest/>'],
      ['BundleConfig.pb', 'bundle-config'],
      ['base/assets/public/assets/index-abc.js', 'const API="https://okifit.okimonkey.com";'],
    ]
    const aab = join(dir, 'fixture.aab')
    buildAab(aab, baseEntries)
    const sha = createHash('sha256').update(readFileSync(aab)).digest('hex')

    let result = runVerifyAab([aab, '--api-base', 'https://okifit.okimonkey.com', '--sha256', sha])
    assert.equal(result.status, 0, result.stderr + result.stdout)
    assert.match(result.stdout, new RegExp(sha))
    assert.match(result.stdout, /UNSIGNED/)
    assert.match(result.stdout, /skipped/)

    result = runVerifyAab([aab, '--api-base', 'https://okifit.okimonkey.com', '--sha256', '0'.repeat(64)])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /SHA-256 mismatch/)

    result = runVerifyAab([aab, '--api-base', 'https://okifit.okimonkey.com', '--require-signed'])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /unsigned/i)

    const missingConfig = join(dir, 'missing-config.aab')
    buildAab(missingConfig, baseEntries.filter(([name]) => name !== 'BundleConfig.pb'))
    result = runVerifyAab([missingConfig, '--api-base', 'https://okifit.okimonkey.com'])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /BundleConfig\.pb/)

    const missingOrigin = join(dir, 'missing-origin.aab')
    buildAab(missingOrigin, baseEntries.map(([name, content]) => name.endsWith('.js')
      ? [name, 'const API="https://other.okimonkey.com";']
      : [name, content]))
    result = runVerifyAab([missingOrigin, '--api-base', 'https://okifit.okimonkey.com'])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /not found/i)

    const signed = join(dir, 'signed.aab')
    buildAab(signed, [...baseEntries, ['META-INF/CERT.RSA', 'signature-fixture']])
    result = runVerifyAab([signed, '--api-base', 'https://okifit.okimonkey.com', '--require-signed'])
    assert.equal(result.status, 0, result.stderr + result.stdout)
    assert.match(result.stdout, /SIGNED/)

    result = runVerifyAab([aab, '--api-base', 'https://okifit.okimonkey.com', '--storepass', 'secret'])
    assert.notEqual(result.status, 0)
    assert.doesNotMatch(result.stderr + result.stdout, /secret/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('verify-aab.py keeps legacy store-preflight JSON mode', () => {
  const dir = mkdtempSync(join(ROOT, '.tmp-release-verify-'))
  try {
    const js = 'const API="https://okifit.okimonkey.com";'
    const commit = 'a'.repeat(40)
    const release = JSON.stringify({
      commit,
      api: 'https://okifit.okimonkey.com',
      entry: '/assets/index-abc.js',
      sha256: createHash('sha256').update(js).digest('hex'),
    })
    const aab = join(dir, 'legacy.aab')
    buildAab(aab, [
      ['base/assets/public/native-release.json', release],
      ['base/assets/public/index.html', '<script src="/assets/index-abc.js"></script>'],
      ['base/assets/public/assets/index-abc.js', js],
    ])
    const result = runVerifyAab([aab, commit])
    assert.equal(result.status, 0, result.stderr + result.stdout)
    const proof = JSON.parse(result.stdout)
    assert.equal(proof.commit, commit)
    assert.deepEqual(proof.signatureFiles, [])
    assert.equal(proof.aabSHA256, createHash('sha256').update(readFileSync(aab)).digest('hex'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('legal config requires all operator values and rejects placeholders', () => {
  const good = {
    LEGAL_NAME: 'OkiFit Operator LLC',
    LEGAL_ADDRESS: '100 Market Street, Springfield',
    SUPPORT_EMAIL: 'support@okifit-operator.com',
  }
  assert.equal(legalConfig(good).ok, true)
  assert.deepEqual(legalConfig({ ...good, LEGAL_NAME: '' }).missing, ['LEGAL_NAME'])
  assert.ok(legalConfig({ ...good, LEGAL_NAME: 'TODO' }).placeholders.includes('LEGAL_NAME'))
  assert.ok(legalConfig({ ...good, SUPPORT_EMAIL: 'support@example.com' }).placeholders.includes('SUPPORT_EMAIL'))
  assert.match(renderLegalContact(good), /mailto:support@okifit-operator\.com/)
  assert.match(renderLegalContact({}), /not configured/i)
})

test('verify-legal fails on missing env and placeholder operator text', () => {
  const good = {
    LEGAL_NAME: 'OkiFit Operator LLC',
    LEGAL_ADDRESS: '100 Market Street, Springfield',
    SUPPORT_EMAIL: 'support@okifit-operator.com',
  }
  assert.equal(verifyLegal({ env: good }).ok, true)
  assert.equal(verifyLegal({ env: {} }).ok, false)

  const dir = mkdtempSync(join(ROOT, '.tmp-release-verify-'))
  try {
    mkdirSync(join(dir, 'public'), { recursive: true })
    writeFileSync(join(dir, 'PRIVACY.md'), 'TODO operator details\n')
    writeFileSync(join(dir, 'public', 'terms.html'), '<p><!--LEGAL--><!--/LEGAL--></p>')
    writeFileSync(join(dir, 'public', 'privacypolicy.html'), '<p><!--LEGAL--><!--/LEGAL--></p>')
    const result = verifyLegal({ env: good, root: dir })
    assert.equal(result.ok, false)
    assert.ok(result.issues.some((issue) => issue.includes('PRIVACY.md:1')))

    writeFileSync(join(dir, 'PRIVACY.md'), 'Operator details are configured from env.\n')
    writeFileSync(join(dir, 'public', 'terms.html'), '<p><!--LEGAL-->Hardcoded Operator<!--/LEGAL--></p>')
    const hardcoded = verifyLegal({ env: good, root: dir })
    assert.equal(hardcoded.ok, false)
    assert.ok(hardcoded.issues.some((issue) => issue.includes('hardcoded inside the LEGAL block')))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
