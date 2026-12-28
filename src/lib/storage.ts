import { createInitialState, defaultProfile } from '../data'
import type { AppState, Profile } from '../types'

export const STORAGE_KEY = 'fitflow-state-v3'
const LEGACY_KEY = 'fit-app-state-v2'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

/**
 * Convert any supported saved shape (v2 or v3) into a valid v3 state.
 * Returns `undefined` for data that is not a Oaki Fit state, so callers never
 * silently replace real data with defaults.
 */
export function migrate(value: unknown): AppState | undefined {
  if (!isObj(value) || !isObj(value.profile) || !Array.isArray(value.workouts)) return undefined
  if (value.version !== 2 && value.version !== 3) return undefined
  const base = createInitialState()
  const rawProfile = value.profile as Partial<Profile>
  const profile: Profile = { ...defaultProfile, ...rawProfile, calorieAdjustment: Number(rawProfile.calorieAdjustment) || 0 }
  const rawPrefs = isObj(value.preferences) ? value.preferences : {}
  return {
    ...base,
    version: 3,
    updatedAt: Number(value.updatedAt) || Date.now(),
    settingsUpdatedAt: Number(value.settingsUpdatedAt) || Number(value.updatedAt) || 0,
    profile,
    preferences: { ...base.preferences, ...rawPrefs },
    workouts: value.workouts.length ? (value.workouts as AppState['workouts']) : base.workouts,
    planSource: value.version === 2 ? 'starter' : ((value.planSource as AppState['planSource']) ?? 'starter'),
    logs: arr(value.logs),
    weightHistory: arr(value.weightHistory),
    bodyFatHistory: arr(value.bodyFatHistory),
    measurements: arr(value.measurements),
    goals: arr(value.goals),
    foodLog: arr(value.foodLog),
    customFoods: arr(value.customFoods),
    water: arr(value.water),
    coachChat: arr(value.coachChat),
    savedMeals: arr(value.savedMeals),
    checkins: arr(value.checkins),
    medLog: arr(value.medLog),
    activeSession: isObj(value.activeSession) ? (value.activeSession as AppState['activeSession']) : undefined,
    deleted: arr<string>(value.deleted),
    healthSteps: arr(value.healthSteps),
    healthDaily: arr(value.healthDaily),
  }
}

export function loadState(): AppState {
  try {
    const current = localStorage.getItem(STORAGE_KEY)
    if (current) return migrate(JSON.parse(current)) ?? createInitialState()
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const migrated = migrate(JSON.parse(legacy))
      if (migrated) return migrated
    }
  } catch {
    // Corrupt storage: fall through to a fresh state, but keep the raw value for recovery.
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) localStorage.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, raw) } catch { /* ignore */ }
  }
  return createInitialState()
}

export function saveState(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

type WithId = { id: string }

function unionById<T extends WithId>(a: T[], b: T[], deleted: Set<string>, preferB: boolean) {
  const map = new Map<string, T>()
  for (const item of preferB ? a : b) if (item?.id && !deleted.has(item.id)) map.set(item.id, item)
  for (const item of preferB ? b : a) if (item?.id && !deleted.has(item.id)) map.set(item.id, item)
  return [...map.values()]
}

/**
 * Merge two copies of the state (local and server). Record collections are unioned by id
 * minus deletions; single-value settings come from whichever copy changed most recently.
 */
export function mergeStates(local: AppState, remote: AppState): AppState {
  const deleted = new Set([...local.deleted, ...remote.deleted])
  const remoteNewer = remote.updatedAt > local.updatedAt
  const newer = remoteNewer ? remote : local
  const byDate = <T extends { date: string }>(x: T[]) => [...x].sort((p, q) => p.date.localeCompare(q.date))
  const byCompleted = (x: AppState['logs']) => [...x].sort((p, q) => q.completedAt.localeCompare(p.completedAt))
  // Weight entries: one per day, newer copy wins for a given day.
  const weights = new Map<string, AppState['weightHistory'][number]>()
  for (const w of [...(remoteNewer ? local : remote).weightHistory, ...newer.weightHistory]) if (!deleted.has(w.id)) weights.set(w.date, w)
  return {
    ...newer,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    // An in-progress workout belongs to the device it was started on.
    activeSession: local.activeSession,
    logs: byCompleted(unionById(local.logs, remote.logs, deleted, remoteNewer)),
    weightHistory: byDate([...weights.values()]),
    foodLog: unionById(local.foodLog, remote.foodLog, deleted, remoteNewer),
    customFoods: unionById(local.customFoods, remote.customFoods, deleted, remoteNewer),
    water: unionById(local.water, remote.water, deleted, remoteNewer),
    savedMeals: unionById(local.savedMeals, remote.savedMeals, deleted, remoteNewer),
    bodyFatHistory: byDate(unionById(local.bodyFatHistory, remote.bodyFatHistory, deleted, remoteNewer)),
    measurements: byDate(unionById(local.measurements, remote.measurements, deleted, remoteNewer)),
    goals: unionById(local.goals, remote.goals, deleted, remoteNewer),
    checkins: unionById(local.checkins, remote.checkins, deleted, remoteNewer),
    medLog: unionById(local.medLog, remote.medLog, deleted, remoteNewer),
    coachChat: unionById(local.coachChat, remote.coachChat, deleted, remoteNewer).sort((p, q) => p.createdAt.localeCompare(q.createdAt)).slice(-80),
    deleted: [...deleted].slice(-2000),
  }
}

/** True when the state holds nothing the user entered. */
export const isPristine = (s: AppState) => !s.profile.onboardingComplete && !s.activeSession && [s.logs,s.foodLog,s.weightHistory,s.water,s.customFoods,s.coachChat,s.savedMeals,s.checkins,s.medLog,s.bodyFatHistory,s.goals,s.measurements,s.healthSteps,s.healthDaily].every(items => !items?.length)
