import type { AppState } from '../types'

const cell = (v: unknown) => {
  if (v === undefined || v === null) return ''
  const s = String(v)
  // Quote when needed; neutralise spreadsheet formulas.
  const numeric = typeof v === 'number' || /^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)
  // Spreadsheet engines may ignore leading whitespace/control characters.
  // eslint-disable-next-line no-control-regex -- control prefixes can bypass spreadsheet formula guards
  const unsafe = /^[\s\u0000-\u001f\ufeff]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s)
  const safe = unsafe && !numeric ? `'${s}` : s
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
const rows = (header: string[], data: unknown[][]) => [header, ...data].map((r) => r.map(cell).join(',')).join('\n') + '\n'

/** Plain spreadsheets of the user's own data. */
export function toCsv(state: AppState, kind: 'food' | 'workouts' | 'weight') {
  if (kind === 'food') {
    return rows(['date', 'meal', 'food', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'source'],
      [...state.foodLog].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)).map((f) => [f.date, f.meal, f.name, f.grams, f.kcal, f.protein, f.carbs, f.fat, f.source]))
  }
  if (kind === 'weight') return rows(['date', 'weight_kg', 'source'], state.weightHistory.map((w) => [w.date, w.weightKg, w.source ?? 'manual']))
  const names = new Map<string, string>()
  state.workouts.forEach((w) => w.exercises.forEach((e) => names.set(e.id, e.name)))
  const data: unknown[][] = []
  for (const l of [...state.logs].reverse()) {
    const sets = (l.sets ?? []).filter((s) => s.done)
    if (!sets.length) data.push([l.completedAt.slice(0, 10), l.title, l.duration, '', '', '', '', ''])
    for (const s of sets) data.push([l.completedAt.slice(0, 10), l.title, l.duration, names.get(s.exerciseId) ?? s.exerciseId, s.setIndex + 1, s.weightKg, s.reps, s.rpe])
  }
  return rows(['date', 'workout', 'minutes', 'exercise', 'set', 'weight_kg', 'reps', 'rpe'], data)
}
