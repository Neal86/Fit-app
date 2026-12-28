import { Capacitor, registerPlugin } from '@capacitor/core'
import type { WorkoutLog } from '../types'

/**
 * Writes finished workouts to Apple Health (HKWorkout + active energy) or Health Connect
 * (ExerciseSessionRecord + ActiveCaloriesBurnedRecord) through the local native plugin in
 * native/oki-health-write. Web builds never write anything.
 */
export type HealthActivity =
  | 'strength' | 'hiit' | 'running' | 'walking' | 'cycling' | 'yoga' | 'flexibility' | 'core' | 'cardio'

export type HealthWorkout = {
  /** Stable id so a retry never creates a duplicate (HKMetadataKeyExternalUUID / clientRecordId). */
  id: string
  activity: HealthActivity
  title: string
  startDate: string
  endDate: string
  kcal: number
}

type OkiHealthWritePlugin = {
  isAvailable(): Promise<{ available: boolean }>
  requestWorkoutAccess(): Promise<{ granted: boolean }>
  saveWorkout(options: HealthWorkout): Promise<{ saved: boolean }>
}

const Native = registerPlugin<OkiHealthWritePlugin>('OkiHealthWrite')

const RULES: [RegExp, HealthActivity][] = [
  [/\b(hiit|interval|tabata|emom|amrap|circuit)\b/i, 'hiit'],
  [/\b(run|running|jog|sprint)/i, 'running'],
  [/\b(walk|walking|hike)/i, 'walking'],
  [/\b(cycl|bike|biking|spin)/i, 'cycling'],
  [/\byoga\b/i, 'yoga'],
  [/\b(stretch|mobility|flexibility|recovery)/i, 'flexibility'],
  [/\b(core|abs)\b/i, 'core'],
  [/\b(cardio|conditioning)\b/i, 'cardio'],
]

/** Health activity type for a workout, from its kind first and then its title. */
export function healthActivity(kind: string | undefined, title: string): HealthActivity {
  const k = (kind ?? '').toLowerCase()
  if (k === 'mobility') return 'flexibility'
  if (k === 'hiit') return 'hiit'
  if (k === 'cardio') return RULES.find(([re, a]) => a !== 'hiit' && re.test(title))?.[1] ?? 'cardio'
  if (k && k !== 'strength') return RULES.find(([re]) => re.test(k))?.[1] ?? 'strength'
  for (const [re, a] of RULES) if (re.test(title)) return a === 'cardio' ? 'cardio' : a
  return 'strength'
}

/** Map a saved workout log to a health record, or undefined when it cannot be written safely. */
export function toHealthWorkout(log: WorkoutLog, kind?: string): HealthWorkout | undefined {
  const start = new Date(log.startedAt).getTime()
  let end = new Date(log.completedAt).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return undefined
  // Paused sessions leave a long wall-clock span: trust the logged active minutes.
  const active = Math.max(1, log.duration) * 60000
  if (end - start > active + 60000 || end <= start) end = start + active
  if (end - start > 12 * 3600000) return undefined
  const kcal = Number.isFinite(log.calories) ? Math.max(0, Math.min(5000, Math.round(log.calories))) : 0
  return {
    id: log.id,
    activity: healthActivity(kind, log.title),
    title: log.title.slice(0, 80),
    startDate: new Date(start).toISOString(),
    endDate: new Date(end).toISOString(),
    kcal,
  }
}

/** True when the preference allows writing (on by default once health sync is connected). */
export function shouldWriteWorkouts(prefs: { healthSync: boolean; healthWriteWorkouts?: boolean }) {
  return prefs.healthSync && prefs.healthWriteWorkouts !== false
}

export async function healthWriteAvailable() {
  if (!Capacitor.isNativePlatform()) return false
  try { return (await Native.isAvailable()).available } catch { return false }
}

/** Ask for write access to workouts and active energy. Resolves false on web or when denied. */
export async function requestWorkoutWrite() {
  if (!Capacitor.isNativePlatform()) return false
  try { return (await Native.requestWorkoutAccess()).granted } catch { return false }
}

/** Save one finished workout. Never throws: a failed write must not break finishing a session. */
export async function writeWorkoutToHealth(log: WorkoutLog, kind?: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  const record = toHealthWorkout(log, kind)
  if (!record) return false
  try {
    if (!(await Native.isAvailable()).available) return false
    return (await Native.saveWorkout(record)).saved
  } catch {
    return false
  }
}
