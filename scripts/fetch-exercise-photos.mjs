#!/usr/bin/env node
// FIT-UX-17: download public-domain exercise demo photos from free-exercise-db
// (https://github.com/yuhonas/free-exercise-db, The Unlicense) for every
// exercise used by the app, and generate src/components/exercise/exercisePhotos.ts.
// Plain Node 20+ (global fetch), no npm dependencies.
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main'
const INDEX_URL = `${BASE}/dist/exercises.json`
const IMAGE_BASE = `${BASE}/exercises`
const OUT_DIR = join(ROOT, 'public', 'exercises')
const GENERATED = join(ROOT, 'src', 'components', 'exercise', 'exercisePhotos.ts')
const TRAINING = join(ROOT, 'src', 'lib', 'training.ts')

// Manual dataset-name overrides for names that do not match by normalised name.
const OVERRIDES = {
  'back-squat': 'Barbell Squat',
  'split-squat': 'Split Squat with Dumbbells',
  'walking-lunge': 'Barbell Walking Lunge',
  'db-rdl': 'Stiff-Legged Dumbbell Deadlift',
  'bench': 'Barbell Bench Press - Medium Grip',
  'pushup': 'Pushups',
  'ohp': 'Barbell Shoulder Press',
  'pike-pushup': 'Handstand Push-Ups',
  'barbell-row': 'Bent Over Barbell Row',
  'cable-row': 'Seated Cable Rows',
  'inverted-row': 'Inverted Row',
  'pullup': 'Pullups',
  'lat-pulldown': 'Wide-Grip Lat Pulldown',
  'db-pullover': 'Bent-Arm Dumbbell Pullover',
  'lateral-raise': 'Side Lateral Raise',
  'reverse-snow': 'Lying Rear Delt Raise',
  'db-curl': 'Dumbbell Bicep Curl',
  'bench-dip': 'Bench Dips',
  'calf-raise': 'Standing Calf Raises',
  'plank': 'Plank',
  'hanging-raise': 'Hanging Leg Raise',
  'bike-intervals': 'Bicycling, Stationary',
  'rower': 'Rowing, Stationary',
  'brisk-walk': 'Walking, Treadmill',
  'catcow': 'Cat Stretch',
  'couch': 'Kneeling Hip Flexor',
  // No honest equivalent with photos in free-exercise-db: keep the SVG fallback.
  'jumping-jacks': null,
  'burpee': null,
  'towel-row': null,
  'hip90': null,
  'thoracic': null,
}

// Exercises the app uses, parsed from the library in src/lib/training.ts.
async function readAppExercises() {
  const src = await readFile(TRAINING, 'utf8')
  const start = src.indexOf('export const EXERCISES')
  const end = src.indexOf('\n]', start)
  const block = src.slice(start, end)
  const re = /\{\s*id:\s*['"]([^'"]+)['"],\s*name:\s*(?:'([^']*)'|"([^"]*)")/g
  const out = []
  let m
  while ((m = re.exec(block))) out.push({ id: m[1], name: m[2] ?? m[3] })
  return out
}

const norm = (s) => s.toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

async function fetchBuffer(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return Buffer.from(await res.arrayBuffer())
}

async function exists(path) {
  try {
    const s = await stat(path)
    return s.size > 0
  } catch {
    return false
  }
}

const force = process.argv.includes('--force')

const apps = await readAppExercises()
if (!apps.length) throw new Error('No app exercises found in src/lib/training.ts')

const index = await fetchBuffer(INDEX_URL).then((buf) => JSON.parse(buf.toString('utf8')))
const byName = new Map(index.map((entry) => [norm(entry.name), entry]))
const byExactName = new Map(index.map((entry) => [entry.name, entry]))

for (const value of Object.values(OVERRIDES)) {
  if (value !== null && !byExactName.has(value)) throw new Error(`Override target not in dataset: ${value}`)
}

const matched = []
const unmatched = []
for (const app of apps) {
  let entry = null
  if (Object.prototype.hasOwnProperty.call(OVERRIDES, app.id)) {
    const target = OVERRIDES[app.id]
    entry = target ? byExactName.get(target) : null
  } else {
    entry = byName.get(norm(app.name)) ?? null
  }
  if (entry && Array.isArray(entry.images) && entry.images.length >= 2) matched.push({ app, entry })
  else unmatched.push(app)
}

let downloaded = 0
let skipped = 0
let totalBytes = 0
let failed = 0

async function downloadEntry({ app, entry }) {
  const dir = join(OUT_DIR, app.id)
  await mkdir(dir, { recursive: true })
  const paths = [entry.images[0], entry.images[1]]
  for (let i = 0; i < 2; i++) {
    const dest = join(dir, `${i}.jpg`)
    if (!force && (await exists(dest))) {
      skipped++
      const s = await stat(dest)
      totalBytes += s.size
      continue
    }
    try {
      if (!paths[i]) throw new Error('dataset entry has no image path')
      const buf = await fetchBuffer(`${IMAGE_BASE}/${paths[i]}`)
      await writeFile(dest, buf)
      downloaded++
      totalBytes += buf.length
    } catch (err) {
      failed++
      console.error(`FAILED ${app.id}/${i}.jpg (${entry.name}): ${err.message}`)
    }
  }
}

for (let i = 0; i < matched.length; i += 6) {
  await Promise.all(matched.slice(i, i + 6).map(downloadEntry))
}

const lines = [
  '// Generated by scripts/fetch-exercise-photos.mjs (FIT-UX-17).',
  '// Photos: free-exercise-db (https://github.com/yuhonas/free-exercise-db), The Unlicense / public domain.',
  '// Maps app exercise id -> [start photo, end photo] paths under public/.',
  'export const EXERCISE_PHOTOS: Record<string, [string, string]> = {',
]
for (const { app } of matched) {
  lines.push(`  '${app.id}': ['/exercises/${app.id}/0.jpg', '/exercises/${app.id}/1.jpg'],`)
}
lines.push('}', '', 'export function exercisePhotosFor(id: string): [string, string] | undefined {', "  return EXERCISE_PHOTOS[id.replace(/-\\d+$/, '')]", '}', '')
await writeFile(GENERATED, lines.join('\n'))

console.log(`Matched: ${matched.length}/${apps.length}  Unmatched: ${unmatched.length}`)
if (unmatched.length) console.log(`Unmatched ids: ${unmatched.map((a) => a.id).join(', ')}`)
console.log(`Images downloaded: ${downloaded}, already present: ${skipped}, failed: ${failed}`)
console.log(`Total image bytes: ${totalBytes} (${(totalBytes / 1024).toFixed(1)} KB)`)
if (failed > 0) process.exitCode = 1
