import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const assets = (await readdir('dist/assets')).sort().map(name => '/assets/' + name)
const shell = ['/index.html','/manifest.webmanifest','/icon.svg','/icon-192.png','/icon-512.png','/icon-maskable.png','/apple-touch-icon.png','/terms.html','/privacypolicy.html',...assets]
const hash = createHash('sha256')
for (const url of shell) hash.update(await readFile(join('dist',url.slice(1))))
const template = await readFile('public/sw.js','utf8')
hash.update(template)
const version = hash.digest('hex').slice(0,16)
await writeFile('dist/sw.js',template.replace("'__BUILD_ID__'",JSON.stringify(version)).replace('/*__PRECACHE__*/ []',JSON.stringify(shell)))
console.log('PWA build:',version,shell.length,'precache resources')

// Record the native origin and exact web entry for verification inside the bundle.
if (process.env.VITE_API_BASE) {
  const { execFileSync } = await import('node:child_process')
  const entry = (await readFile('dist/index.html', 'utf8')).match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1]
  if (!entry) throw new Error('Missing native web entry')
  const bundle = await readFile(join('dist', entry))
  if (!bundle.includes(process.env.VITE_API_BASE)) throw new Error('Native origin missing from compiled JS')
  const commit = process.env.GITHUB_SHA || execFileSync('git', ['rev-parse','HEAD'], { encoding: 'utf8' }).trim()
  await writeFile('dist/native-release.json', JSON.stringify({
    commit, api: process.env.VITE_API_BASE, entry, sha256: createHash('sha256').update(bundle).digest('hex')
  }))
}
