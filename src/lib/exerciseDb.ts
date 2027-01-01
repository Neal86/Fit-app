import { useEffect, useState } from 'react'
import type { Equipment, Level } from '../types'
import type { Muscle } from './muscles'

/**
 * The extended exercise library (800+ moves from free-exercise-db, public domain).
 * It lives in public/exercise-db/index.json and is fetched only when someone searches it or opens one of its
 * exercises, so it never grows the app bundle. Ids start with `fdb-`.
 */
export type DbExercise = {
  id: string
  name: string
  category: string
  equipment: Equipment[]
  gear: string
  level: Level
  weighted: boolean
  kind: 'strength' | 'cardio' | 'mobility'
  primary: string[]
  secondary: string[]
  steps: string[]
  photos: boolean
}

export const EXERCISE_DB_URL = '/exercise-db/index.json'
export const DB_PREFIX = 'fdb-'

export const isDbExerciseId = (id: string) => id.startsWith(DB_PREFIX)

/** Workouts add `-2`, `-3` to repeated exercises; library ids never end in a number. */
export const baseDbId = (id: string) => id.replace(/-\d+$/, '')

let cache: Map<string, DbExercise> | null = null
let pending: Promise<Map<string, DbExercise>> | null = null
let byName: Map<string, DbExercise> | null = null

export function loadExerciseDb(): Promise<Map<string, DbExercise>> {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = fetch(EXERCISE_DB_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`exercise library ${res.status}`)
        return res.json() as Promise<{ exercises: DbExercise[] }>
      })
      .then((data) => {
        cache = new Map(data.exercises.map((e) => [e.id, e]))
        byName = null
        return cache
      })
      .catch((err) => {
        pending = null
        throw err
      })
  }
  return pending
}

/** The record if the library is already loaded (sync, for helpers that cannot wait). */
export function cachedDbExercise(id: string): DbExercise | undefined {
  return cache?.get(baseDbId(id))
}

/** For tests only. */
export function resetExerciseDbCache() {
  cache = null
  pending = null
  byName = null
}

/** Lower case, no punctuation or bracketed notes, every word singular: "Barbell Squats" and "barbell squat" match. */
export function canonicalExerciseName(name: string) {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length >= 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ')
}

function nameIndex(db: Map<string, DbExercise>) {
  const index = new Map<string, DbExercise>()
  const usable = [...db.values()].filter((e) => e.photos)
  // Exact names win over shortened variants such as "Barbell Bench Press" for "Barbell Bench Press - Medium Grip".
  for (const e of usable) {
    const key = canonicalExerciseName(e.name)
    if (key && !index.has(key)) index.set(key, e)
  }
  for (const e of usable) {
    const short = canonicalExerciseName(e.name.split(' - ')[0])
    if (short && !index.has(short)) index.set(short, e)
  }
  return index
}

/**
 * Finds a library exercise by its English name (as the AI plan writes it). Works only once the library is loaded;
 * call loadExerciseDb() first. Undefined when nothing matches.
 */
export function findDbExerciseByName(name: string): DbExercise | undefined {
  if (!cache) return undefined
  if (!byName) byName = nameIndex(cache)
  return byName.get(canonicalExerciseName(name))
}

export function dbPhotos(id: string): [string, string] {
  const base = baseDbId(id)
  return [`/exercise-db/img/${base}-0.webp`, `/exercise-db/img/${base}-1.webp`]
}

const MUSCLE_MAP: Record<string, Muscle> = {
  chest: 'chest', lats: 'back', 'middle back': 'back', 'lower back': 'back', traps: 'back', neck: 'back',
  shoulders: 'shoulders', biceps: 'arms', triceps: 'arms', forearms: 'arms', abdominals: 'core',
  glutes: 'glutes', abductors: 'glutes', quadriceps: 'quads', adductors: 'quads', hamstrings: 'hamstrings', calves: 'calves',
}

export function dbMuscles(names: string[]): Muscle[] {
  const out: Muscle[] = []
  for (const n of names) {
    const m = MUSCLE_MAP[n]
    if (m && !out.includes(m)) out.push(m)
  }
  return out
}

const RANK: Record<Level, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 }

/** Lower case without accents, so "flexion" finds "Flexión" (Chinese is unchanged). */
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Library search: every word must appear in the name, gear or muscles; filtered to the user's setup and level. */
export function searchExerciseDb(
  db: Map<string, DbExercise>,
  query: string,
  opts: { equipment: Equipment; level: Level; exclude?: Set<string>; category?: string; limit?: number; alias?: (id: string) => string | undefined },
): DbExercise[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  // Latin words must start a word ("row" finds "Seated Cable Rows", not "Narrow Stance Squats"); Chinese matches anywhere.
  const tests = words.map((w) => {
    if (!/[a-z0-9]/.test(w)) return (hay: string) => hay.includes(w)
    const re = new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
    return (hay: string) => re.test(hay)
  })
  const out: { e: DbExercise; score: number }[] = []
  for (const e of db.values()) {
    if (!e.photos || opts.exclude?.has(e.id) || !e.equipment.includes(opts.equipment) || RANK[e.level] > RANK[opts.level]) continue
    const alias = fold(opts.alias?.(e.id) ?? '')
    const name = `${e.name.toLowerCase()} ${alias}`
    const hay = `${name} ${e.gear} ${e.primary.join(' ')} ${e.category.toLowerCase()}`
    if (!tests.every((test) => test(hay))) continue
    let score = 0
    if (words.length && (name.startsWith(words[0]) || alias.startsWith(words[0]))) score += 3
    if (tests.every((test) => test(name))) score += 2
    if (opts.category && e.category === opts.category) score += 1
    out.push({ e, score })
  }
  out.sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name))
  return out.slice(0, opts.limit ?? 40).map((x) => x.e)
}

/** Loads the library record for an `fdb-` id; undefined for built-in exercises or while loading. */
export function useDbExercise(id: string): DbExercise | undefined {
  const isDb = isDbExerciseId(id)
  const [record, setRecord] = useState<DbExercise | undefined>(() => (isDb ? cachedDbExercise(id) : undefined))
  useEffect(() => {
    if (!isDb || record?.id === baseDbId(id)) return
    let alive = true
    loadExerciseDb().then((db) => { if (alive) setRecord(db.get(baseDbId(id))) }).catch(() => undefined)
    return () => { alive = false }
  }, [id, isDb, record])
  return record
}
