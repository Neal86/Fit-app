import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  baseDbId, cachedDbExercise, dbMuscles, dbPhotos, isDbExerciseId, loadExerciseDb, resetExerciseDbCache, searchExerciseDb,
  type DbExercise,
} from './lib/exerciseDb'
import { exercisePhotosFor } from './components/exercise/exercisePhotos'
import { musclesFor } from './lib/muscles'

const indexPath = resolve(process.cwd(), 'public/exercise-db/index.json')
const index = JSON.parse(readFileSync(indexPath, 'utf8')) as { count: number; source: string; exercises: DbExercise[] }

afterEach(() => {
  resetExerciseDbCache()
  vi.unstubAllGlobals()
})

describe('exercise library data (FIT-PEER-04)', () => {
  it('ships 800+ exercises with photos, steps and a public-domain source note', () => {
    expect(index.count).toBe(index.exercises.length)
    expect(index.exercises.length).toBeGreaterThanOrEqual(800)
    expect(index.source).toMatch(/free-exercise-db/)
    for (const e of index.exercises) {
      expect(e.id).toMatch(/^fdb-[a-z0-9-]+$/)
      expect(e.id).not.toMatch(/-\d+$/)
      expect(e.photos).toBe(true)
      expect(e.steps.length).toBeGreaterThan(0)
      expect(e.equipment).toContain('gym')
    }
  })

  it('has unique ids and both photos on disk for a sample', () => {
    const ids = new Set(index.exercises.map((e) => e.id))
    expect(ids.size).toBe(index.exercises.length)
    for (const e of index.exercises.filter((_, i) => i % 50 === 0)) {
      for (const p of dbPhotos(e.id)) expect(existsSync(resolve(process.cwd(), 'public', p.slice(1)))).toBe(true)
    }
  })

  it('covers every training setting with enough choice', () => {
    const count = (eq: string) => index.exercises.filter((e) => e.equipment.includes(eq as DbExercise['equipment'][number])).length
    expect(count('gym')).toBe(index.exercises.length)
    expect(count('dumbbells')).toBeGreaterThan(300)
    expect(count('bodyweight')).toBeGreaterThan(200)
  })
})

describe('exercise library helpers', () => {
  const sample: DbExercise[] = [
    { id: 'fdb-goblet-squat', name: 'Goblet Squat', category: 'Legs', equipment: ['gym', 'dumbbells'], gear: 'kettlebells', level: 'Beginner', weighted: true, kind: 'strength', primary: ['quadriceps'], secondary: ['glutes', 'hamstrings'], steps: ['Hold the bell at your chest.'], photos: true },
    { id: 'fdb-barbell-squat', name: 'Barbell Squat', category: 'Legs', equipment: ['gym'], gear: 'barbell', level: 'Intermediate', weighted: true, kind: 'strength', primary: ['quadriceps'], secondary: [], steps: ['Unrack.'], photos: true },
    { id: 'fdb-pistol-squat', name: 'Pistol Squat', category: 'Legs', equipment: ['gym', 'dumbbells', 'bodyweight'], gear: 'body only', level: 'Advanced', weighted: false, kind: 'strength', primary: ['quadriceps'], secondary: [], steps: ['Stand on one leg.'], photos: true },
  ]
  const db = new Map(sample.map((e) => [e.id, e]))

  it('recognises library ids and strips workout repeat suffixes', () => {
    expect(isDbExerciseId('fdb-goblet-squat')).toBe(true)
    expect(isDbExerciseId('goblet-squat')).toBe(false)
    expect(baseDbId('fdb-goblet-squat-2')).toBe('fdb-goblet-squat')
    expect(exercisePhotosFor('fdb-goblet-squat-2')).toEqual(['/exercise-db/img/fdb-goblet-squat-0.webp', '/exercise-db/img/fdb-goblet-squat-1.webp'])
  })

  it('filters search by setup and level, and ranks name matches first', () => {
    expect(searchExerciseDb(db, 'squat', { equipment: 'dumbbells', level: 'Beginner' }).map((e) => e.id)).toEqual(['fdb-goblet-squat'])
    expect(searchExerciseDb(db, 'squat', { equipment: 'gym', level: 'Advanced' }).map((e) => e.id)).toHaveLength(3)
    expect(searchExerciseDb(db, 'barbell squat', { equipment: 'gym', level: 'Advanced' })[0].id).toBe('fdb-barbell-squat')
    expect(searchExerciseDb(db, 'squat', { equipment: 'gym', level: 'Advanced', exclude: new Set(['fdb-goblet-squat']) })).toHaveLength(2)
  })

  it('maps library muscles to the app body map', () => {
    expect(dbMuscles(['quadriceps', 'adductors', 'lats', 'middle back', 'biceps'])).toEqual(['quads', 'back', 'arms'])
  })

  it('loads the index once, then answers muscles synchronously', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ exercises: sample }) }))
    vi.stubGlobal('fetch', fetchMock)
    expect(musclesFor('fdb-goblet-squat')).toEqual([])
    await Promise.all([loadExerciseDb(), loadExerciseDb()])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/exercise-db/index.json')
    expect(cachedDbExercise('fdb-goblet-squat-3')?.name).toBe('Goblet Squat')
    expect(musclesFor('fdb-goblet-squat')).toEqual(['quads'])
  })

  it('retries after a failed load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503 })))
    await expect(loadExerciseDb()).rejects.toThrow(/503/)
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ exercises: sample }) })))
    expect((await loadExerciseDb()).size).toBe(3)
  })
})
