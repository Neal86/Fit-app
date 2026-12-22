import type { AppState } from '../types'

/** Record collections synced one item at a time. */
export const COLLECTIONS = ['logs', 'weightHistory', 'foodLog', 'customFoods', 'water', 'coachChat', 'savedMeals', 'checkins', 'bodyFatHistory', 'goals', 'measurements'] as const
export type Collection = (typeof COLLECTIONS)[number]
type Item = { id: string }

export type SyncRecord = { coll: Collection; id: string; data: unknown | null }
export type PullResult = { rev: number; settings?: { data: Settings; updatedAt: number }; records: SyncRecord[] }
export type Settings = Pick<AppState, 'profile' | 'preferences' | 'workouts' | 'planSource'>

/** Pending local changes: key → change counter, so edits made mid-sync are not lost. */
export type Pending = { settings: number; records: Record<string, number> }

const key = (coll: string, id: string) => `${coll}\u0000${id}`
export const splitKey = (k: string) => { const [coll, id] = k.split('\u0000'); return { coll: coll as Collection, id } }

export const settingsOf = (s: AppState): Settings => ({ profile: s.profile, preferences: s.preferences, workouts: s.workouts, planSource: s.planSource })

export const settingsChanged = (a: AppState, b: AppState) =>
  a.profile !== b.profile || a.preferences !== b.preferences || a.workouts !== b.workouts || a.planSource !== b.planSource

/**
 * Which records changed between two states. Relies on immutable updates: an unchanged
 * item keeps its object identity, so only touched items are reported.
 */
export function diffRecords(prev: AppState, next: AppState): string[] {
  const changed: string[] = []
  for (const coll of COLLECTIONS) {
    const a = prev[coll] as Item[]
    const b = next[coll] as Item[]
    if (a === b) continue
    const before = new Map(a.map((i) => [i.id, i]))
    const after = new Map(b.map((i) => [i.id, i]))
    for (const [id, item] of after) if (before.get(id) !== item) changed.push(key(coll, id))
    for (const id of before.keys()) if (!after.has(id)) changed.push(key(coll, id))
  }
  return changed
}

/** Every record in a state, for the first upload from a device that already has data. */
export function allRecordKeys(state: AppState) {
  return COLLECTIONS.flatMap((coll) => (state[coll] as Item[]).map((i) => key(coll, i.id)))
}

export function buildPush(state: AppState, pending: Pending, baseRev?: number, accountId?: string) {
  const records: SyncRecord[] = Object.keys(pending.records).map((k) => {
    const { coll, id } = splitKey(k)
    const item = (state[coll] as Item[]).find((i) => i.id === id)
    return { coll, id, data: item ?? null }
  })
  return {
    ...(baseRev === undefined ? {} : { baseRev }),
    ...(accountId ? { accountId } : {}),
    records,
    settings: pending.settings ? { data: settingsOf(state), updatedAt: state.settingsUpdatedAt ?? state.updatedAt } : undefined,
  }
}

/** A change made during a network request may overlap a remote delta.
 * The revision must not advance unless the delta is our own acknowledged push.
 * Keep local edits pending for an explicit conflict resolution instead. */
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k,v]) => [k,canonical(v)]))
  return value
}
const same = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))
export function pullConflicts(result: PullResult, pending: Pending, sent?: ReturnType<typeof buildPush>) {
  for (const r of result.records) {
    if (!pending.records[key(r.coll,r.id)]) continue
    const own = sent?.records.find(x => x.coll === r.coll && x.id === r.id)
    if (!own || !same(own.data, r.data)) return true
  }
  return !!(result.settings && pending.settings && (!sent?.settings || !same(sent.settings.data, result.settings.data)))
}

const SORTERS: Partial<Record<Collection, (a: never, b: never) => number>> = {
  logs: (a: { completedAt: string }, b: { completedAt: string }) => b.completedAt.localeCompare(a.completedAt),
  measurements: (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date),
  bodyFatHistory: (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date),
  weightHistory: (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date),
  coachChat: (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt),
}

/** Apply a server delta. Records with unsent local edits are left alone (local wins until pushed). */
export function applyPull(state: AppState, result: PullResult, pending: Pending): AppState {
  let next = state
  const byColl = new Map<Collection, SyncRecord[]>()
  for (const r of result.records) {
    if (!COLLECTIONS.includes(r.coll) || pending.records[key(r.coll, r.id)]) continue
    byColl.set(r.coll, [...(byColl.get(r.coll) ?? []), r])
  }
  for (const [coll, recs] of byColl) {
    const map = new Map((next[coll] as Item[]).map((i) => [i.id, i]))
    for (const r of recs) {
      if (r.data === null) map.delete(r.id)
      else map.set(r.id, r.data as Item)
    }
    let items = [...map.values()]
    const sort = SORTERS[coll]
    if (sort) items = items.sort(sort as (a: Item, b: Item) => number)
    // Weight: keep one entry per day (latest wins).
    if (coll === 'weightHistory') {
      const perDay = new Map<string, Item>()
      for (const w of items as (Item & { date: string })[]) perDay.set(w.date, w)
      items = [...perDay.values()]
    }
    next = { ...next, [coll]: items }
  }
  const remote = result.settings
  if (remote && !pending.settings) {
    const d = remote.data
    // Only settings keys: never let a settings payload overwrite record collections.
    next = { ...next, profile: d.profile ?? next.profile, preferences: { ...next.preferences, ...d.preferences }, workouts: d.workouts ?? next.workouts, planSource: d.planSource ?? next.planSource, settingsUpdatedAt: remote.updatedAt }
  }
  return next
}

const PENDING_KEY = 'fitflow-sync-pending'
const REV_KEY = 'fitflow-sync-rev'

export function loadPending(): Pending {
  try { const raw = localStorage.getItem(PENDING_KEY); if (raw) return JSON.parse(raw) as Pending } catch { /* ignore */ }
  return { settings: 0, records: {} }
}
export function savePending(p: Pending) { try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)) } catch { /* ignore */ } }
export const maxPendingCounter = (p: Pending) => Object.values(p.records).reduce((max, v) => Math.max(max, v), Math.max(0, p.settings))
export const hasPending = (p: Pending) => p.settings > 0 || Object.keys(p.records).length > 0
export const loadRev = () => Number(localStorage.getItem(REV_KEY) || 0)
export const saveRev = (rev: number) => { try { localStorage.setItem(REV_KEY, String(rev)) } catch { /* ignore */ } }
