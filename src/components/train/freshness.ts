import { MUSCLES, musclesFor, type Muscle } from '../../lib/muscles'
import type { WorkoutLog } from '../../types'

export type FreshnessStatus = 'fresh' | 'recovering' | 'tired' | 'neutral'
export type FreshnessEntry = { status: FreshnessStatus; last?: number; hours?: number }
export type MuscleFreshness = Record<Muscle, FreshnessEntry>

/**
 * Recovery/freshness per muscle group derived from recent logged sessions.
 * Neutral when a muscle has no recorded work; not a medical recovery score.
 */
export function muscleFreshness(logs: WorkoutLog[], now = Date.now()): MuscleFreshness {
  const last: Partial<Record<Muscle, number>> = {}
  for (const log of logs) {
    const when = Date.parse(log.completedAt)
    if (!Number.isFinite(when) || when > now) continue
    const sets = (log.sets ?? []).filter((s) => s.done)
    const exerciseIds = sets.length
      ? sets.map((s) => s.exerciseId)
      : log.completedExerciseIds
    for (const id of exerciseIds) {
      for (const m of musclesFor(id)) {
        last[m] = Math.max(last[m] ?? 0, when)
      }
    }
  }
  const result = {} as MuscleFreshness
  for (const m of MUSCLES) {
    const when = last[m]
    if (when === undefined) {
      result[m] = { status: 'neutral' }
      continue
    }
    const hours = Math.max(0, (now - when) / 3600000)
    const status: FreshnessStatus = hours < 24 ? 'tired' : hours < 48 ? 'recovering' : 'fresh'
    result[m] = { status, last: when, hours }
  }
  return result
}

export type LastPerformance = { weightKg?: number; reps?: number; sets?: number }

/** Most recent completed working sets for an exercise across all logs. */
export function lastPerformance(logs: WorkoutLog[], exerciseId: string): LastPerformance | undefined {
  const sorted = [...logs].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
  for (const log of sorted) {
    const sets = (log.sets ?? []).filter((s) => s.exerciseId === exerciseId && s.done)
    if (!sets.length) continue
    const weights = sets.map((s) => s.weightKg).filter((w): w is number => w !== undefined && w > 0)
    const reps = sets.map((s) => s.reps).filter((r): r is number => r !== undefined && r > 0)
    if (weights.length) {
      return { weightKg: Math.max(...weights), reps: reps.length ? Math.max(...reps) : undefined, sets: sets.length }
    }
    if (reps.length) return { reps: Math.max(...reps), sets: sets.length }
    return { sets: sets.length }
  }
  return undefined
}
