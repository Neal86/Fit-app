import { findDbExerciseByName } from './exerciseDb'
import type { Equipment, Exercise, Goal, Level, Profile, SetEntry, Workout, WorkoutKind, WorkoutLog } from '../types'
import type { Msg } from '../i18n'

type Pattern =
  | 'squat' | 'hinge' | 'lunge' | 'hpush' | 'vpush' | 'hpull' | 'vpull'
  | 'arms' | 'calves' | 'core' | 'cardio' | 'mobility' | 'shoulders'

type LibraryExercise = {
  id: string
  name: string
  pattern: Pattern
  category: string
  equipment: Equipment[]
  minLevel: Level
  weighted: boolean
  lower?: boolean
  notes?: string
}

/** Exercise library. `equipment` lists every setting the exercise can be done in. */
export const EXERCISES: LibraryExercise[] = [
  { id: 'back-squat', name: 'Back Squat', pattern: 'squat', category: 'Legs', equipment: ['gym'], minLevel: 'Intermediate', weighted: true, lower: true, notes: 'Brace before each rep; depth you can control.' },
  { id: 'goblet-squat', name: 'Goblet Squat', pattern: 'squat', category: 'Legs', equipment: ['gym', 'dumbbells'], minLevel: 'Beginner', weighted: true, lower: true },
  { id: 'leg-press', name: 'Leg Press', pattern: 'squat', category: 'Legs', equipment: ['gym'], minLevel: 'Beginner', weighted: true, lower: true },
  { id: 'bw-squat', name: 'Bodyweight Squat', pattern: 'squat', category: 'Legs', equipment: ['bodyweight'], minLevel: 'Beginner', weighted: false, lower: true },
  { id: 'split-squat', name: 'Bulgarian Split Squat', pattern: 'lunge', category: 'Legs', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Intermediate', weighted: true, lower: true },
  { id: 'walking-lunge', name: 'Walking Lunge', pattern: 'lunge', category: 'Legs', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: true, lower: true },
  { id: 'rdl', name: 'Romanian Deadlift', pattern: 'hinge', category: 'Hamstrings', equipment: ['gym'], minLevel: 'Intermediate', weighted: true, lower: true, notes: 'Hips back, neutral spine, bar close to legs.' },
  { id: 'trap-deadlift', name: 'Trap Bar Deadlift', pattern: 'hinge', category: 'Full body', equipment: ['gym'], minLevel: 'Beginner', weighted: true, lower: true },
  { id: 'db-rdl', name: 'Dumbbell Romanian Deadlift', pattern: 'hinge', category: 'Hamstrings', equipment: ['dumbbells', 'gym'], minLevel: 'Beginner', weighted: true, lower: true },
  { id: 'glute-bridge', name: 'Single-Leg Glute Bridge', pattern: 'hinge', category: 'Glutes', equipment: ['bodyweight'], minLevel: 'Beginner', weighted: false, lower: true },
  { id: 'bench', name: 'Bench Press', pattern: 'hpush', category: 'Chest', equipment: ['gym'], minLevel: 'Intermediate', weighted: true, notes: 'Keep shoulder blades retracted.' },
  { id: 'db-press', name: 'Dumbbell Bench Press', pattern: 'hpush', category: 'Chest', equipment: ['gym', 'dumbbells'], minLevel: 'Beginner', weighted: true },
  { id: 'pushup', name: 'Push-ups', pattern: 'hpush', category: 'Chest', equipment: ['bodyweight', 'dumbbells', 'gym'], minLevel: 'Beginner', weighted: false, notes: 'Elevate hands to make it easier.' },
  { id: 'ohp', name: 'Overhead Press', pattern: 'vpush', category: 'Shoulders', equipment: ['gym'], minLevel: 'Intermediate', weighted: true },
  { id: 'db-ohp', name: 'Seated Dumbbell Press', pattern: 'vpush', category: 'Shoulders', equipment: ['gym', 'dumbbells'], minLevel: 'Beginner', weighted: true },
  { id: 'pike-pushup', name: 'Pike Push-ups', pattern: 'vpush', category: 'Shoulders', equipment: ['bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'barbell-row', name: 'Barbell Row', pattern: 'hpull', category: 'Back', equipment: ['gym'], minLevel: 'Intermediate', weighted: true },
  { id: 'cable-row', name: 'Seated Cable Row', pattern: 'hpull', category: 'Back', equipment: ['gym'], minLevel: 'Beginner', weighted: true },
  { id: 'db-row', name: 'One-Arm Dumbbell Row', pattern: 'hpull', category: 'Back', equipment: ['gym', 'dumbbells'], minLevel: 'Beginner', weighted: true },
  { id: 'inverted-row', name: 'Inverted Row (table or bar)', pattern: 'hpull', category: 'Back', equipment: ['bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'pullup', name: 'Pull-ups', pattern: 'vpull', category: 'Back', equipment: ['gym', 'bodyweight'], minLevel: 'Intermediate', weighted: false },
  { id: 'lat-pulldown', name: 'Lat Pulldown', pattern: 'vpull', category: 'Back', equipment: ['gym'], minLevel: 'Beginner', weighted: true },
  { id: 'db-pullover', name: 'Dumbbell Pullover', pattern: 'vpull', category: 'Back', equipment: ['dumbbells'], minLevel: 'Beginner', weighted: true },
  { id: 'towel-row', name: 'Doorframe Towel Row', pattern: 'vpull', category: 'Back', equipment: ['bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'lateral-raise', name: 'Lateral Raise', pattern: 'shoulders', category: 'Shoulders', equipment: ['gym', 'dumbbells'], minLevel: 'Beginner', weighted: true },
  { id: 'face-pull', name: 'Face Pull', pattern: 'shoulders', category: 'Rear delts', equipment: ['gym'], minLevel: 'Beginner', weighted: true },
  { id: 'reverse-snow', name: 'Prone Y-T Raise', pattern: 'shoulders', category: 'Upper back', equipment: ['bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'db-curl', name: 'Dumbbell Curl', pattern: 'arms', category: 'Arms', equipment: ['gym', 'dumbbells'], minLevel: 'Beginner', weighted: true },
  { id: 'triceps-pushdown', name: 'Triceps Pushdown', pattern: 'arms', category: 'Arms', equipment: ['gym'], minLevel: 'Beginner', weighted: true },
  { id: 'bench-dip', name: 'Bench Dip', pattern: 'arms', category: 'Arms', equipment: ['bodyweight', 'dumbbells'], minLevel: 'Beginner', weighted: false },
  { id: 'calf-raise', name: 'Standing Calf Raise', pattern: 'calves', category: 'Calves', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false, lower: true },
  { id: 'plank', name: 'Front Plank', pattern: 'core', category: 'Core', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'dead-bug', name: 'Dead Bug', pattern: 'core', category: 'Core', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'hanging-raise', name: 'Hanging Knee Raise', pattern: 'core', category: 'Core', equipment: ['gym'], minLevel: 'Intermediate', weighted: false },
  { id: 'bike-intervals', name: 'Bike Intervals', pattern: 'cardio', category: 'Cardio', equipment: ['gym'], minLevel: 'Beginner', weighted: false },
  { id: 'rower', name: 'Rowing Intervals', pattern: 'cardio', category: 'Cardio', equipment: ['gym'], minLevel: 'Intermediate', weighted: false },
  { id: 'jumping-jacks', name: 'Jumping Jacks', pattern: 'cardio', category: 'Cardio', equipment: ['bodyweight', 'dumbbells'], minLevel: 'Beginner', weighted: false },
  { id: 'burpee', name: 'Burpees', pattern: 'cardio', category: 'Cardio', equipment: ['bodyweight', 'dumbbells'], minLevel: 'Intermediate', weighted: false },
  { id: 'brisk-walk', name: 'Brisk Walk or Easy Jog', pattern: 'cardio', category: 'Cardio', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'catcow', name: 'Cat–Cow', pattern: 'mobility', category: 'Spine', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'hip90', name: '90/90 Hip Switch', pattern: 'mobility', category: 'Hips', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'thoracic', name: 'Open Book Rotation', pattern: 'mobility', category: 'Upper back', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'couch', name: 'Couch Stretch', pattern: 'mobility', category: 'Hip flexors', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
  { id: 'worlds-greatest', name: "World's Greatest Stretch", pattern: 'mobility', category: 'Full body', equipment: ['gym', 'dumbbells', 'bodyweight'], minLevel: 'Beginner', weighted: false },
]

const LEVEL_RANK: Record<Level, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 }

type Prescription = { sets: number; reps: string; rest: number }

/** Sets, reps and rest by goal and level for main lifts and accessories. */
export function prescription(goal: Goal, level: Level, role: 'main' | 'accessory' | 'core' | 'cardio' | 'mobility'): Prescription {
  const extra = level === 'Advanced' ? 1 : 0
  if (role === 'mobility') return { sets: 2, reps: '45 sec', rest: 20 }
  if (role === 'core') return { sets: 3, reps: goal === 'Improve endurance' ? '45 sec' : '30–45 sec', rest: 45 }
  if (role === 'cardio') {
    if (goal === 'Improve endurance') return { sets: 1, reps: '20–30 min', rest: 0 }
    return { sets: 6 + extra * 2, reps: '30 sec hard', rest: 60 }
  }
  switch (goal) {
    case 'Build muscle':
      return role === 'main' ? { sets: 3 + extra + (level === 'Beginner' ? 0 : 1), reps: '6–10', rest: 120 } : { sets: 3, reps: '10–15', rest: 75 }
    case 'Lose fat':
      return role === 'main' ? { sets: 3 + extra, reps: '8–12', rest: 90 } : { sets: 3, reps: '12–15', rest: 60 }
    case 'Improve endurance':
      return role === 'main' ? { sets: 3, reps: '12–15', rest: 60 } : { sets: 2 + extra, reps: '15–20', rest: 45 }
    case 'Stay active':
    default:
      return role === 'main' ? { sets: 2 + extra, reps: '10–12', rest: 75 } : { sets: 2, reps: '12–15', rest: 60 }
  }
}

type SlotRole = 'main' | 'accessory' | 'core' | 'cardio' | 'mobility'
type Template = { key: string; title: string; kind: WorkoutKind; description: string; slots: [Pattern, SlotRole][] }

const TEMPLATES: Record<string, Template> = {
  fullA: { key: 'full-a', title: 'Full Body A', kind: 'strength', description: 'Squat, push and pull in one balanced session.', slots: [['squat', 'main'], ['hpush', 'main'], ['hpull', 'main'], ['hinge', 'accessory'], ['shoulders', 'accessory'], ['core', 'core']] },
  fullB: { key: 'full-b', title: 'Full Body B', kind: 'strength', description: 'Hinge-led full-body work with vertical push and pull.', slots: [['hinge', 'main'], ['vpush', 'main'], ['vpull', 'main'], ['lunge', 'accessory'], ['arms', 'accessory'], ['core', 'core']] },
  fullC: { key: 'full-c', title: 'Full Body C', kind: 'strength', description: 'Single-leg strength and upper-body volume.', slots: [['lunge', 'main'], ['hpush', 'main'], ['vpull', 'main'], ['hinge', 'accessory'], ['calves', 'accessory'], ['core', 'core']] },
  upper: { key: 'upper', title: 'Upper Body', kind: 'strength', description: 'Pressing and pulling for chest, back, shoulders and arms.', slots: [['hpush', 'main'], ['hpull', 'main'], ['vpush', 'main'], ['vpull', 'accessory'], ['shoulders', 'accessory'], ['arms', 'accessory']] },
  lower: { key: 'lower', title: 'Lower Body', kind: 'strength', description: 'Leg strength and posterior-chain capacity.', slots: [['squat', 'main'], ['hinge', 'main'], ['lunge', 'accessory'], ['calves', 'accessory'], ['core', 'core']] },
  push: { key: 'push', title: 'Push', kind: 'strength', description: 'Chest, shoulders and triceps.', slots: [['hpush', 'main'], ['vpush', 'main'], ['hpush', 'accessory'], ['shoulders', 'accessory'], ['arms', 'accessory']] },
  pull: { key: 'pull', title: 'Pull', kind: 'strength', description: 'Back, rear delts and biceps.', slots: [['vpull', 'main'], ['hpull', 'main'], ['hpull', 'accessory'], ['shoulders', 'accessory'], ['arms', 'accessory']] },
  legs: { key: 'legs', title: 'Legs', kind: 'strength', description: 'Quads, hamstrings, glutes and calves.', slots: [['squat', 'main'], ['hinge', 'main'], ['lunge', 'accessory'], ['calves', 'accessory'], ['core', 'core']] },
  conditioning: { key: 'conditioning', title: 'Conditioning', kind: 'conditioning', description: 'Intervals and circuits to build work capacity.', slots: [['cardio', 'cardio'], ['squat', 'accessory'], ['hpush', 'accessory'], ['hpull', 'accessory'], ['core', 'core']] },
  cardio: { key: 'cardio', title: 'Aerobic Base', kind: 'conditioning', description: 'Steady aerobic work plus light strength.', slots: [['cardio', 'cardio'], ['lunge', 'accessory'], ['core', 'core'], ['mobility', 'mobility']] },
  mobility: { key: 'mobility', title: 'Mobility & Recovery', kind: 'mobility', description: 'Restore range of motion between training days.', slots: [['mobility', 'mobility'], ['mobility', 'mobility'], ['mobility', 'mobility'], ['mobility', 'mobility'], ['core', 'core']] },
}

/** Which templates to use for a goal and number of sessions per week. */
export function splitFor(goal: Goal, sessions: number): Template[] {
  const t = TEMPLATES
  const n = Math.min(7, Math.max(1, Math.round(sessions)))
  const strength: Record<number, Template[]> = {
    1: [t.fullA], 2: [t.fullA, t.fullB], 3: [t.fullA, t.fullB, t.fullC],
    4: [t.upper, t.lower, t.upper, t.lower], 5: [t.upper, t.lower, t.push, t.pull, t.legs],
    6: [t.push, t.pull, t.legs, t.push, t.pull, t.legs], 7: [t.push, t.pull, t.legs, t.push, t.pull, t.legs, t.mobility],
  }
  let plan = [...strength[n]]
  const swap = (count: number, tpl: Template) => {
    for (let i = plan.length - 1, swapped = 0; i >= 0 && swapped < count; i -= 2, swapped++) plan[i] = tpl
  }
  if (goal === 'Lose fat' && n >= 3) swap(n >= 5 ? 2 : 1, t.conditioning)
  if (goal === 'Improve endurance') {
    plan = n === 1 ? [t.conditioning] : [...strength[Math.max(1, Math.ceil(n / 2))].slice(0, Math.ceil(n / 2))]
    while (plan.length < n) plan.push(plan.length % 2 ? t.cardio : t.conditioning)
  }
  if (goal === 'Stay active' && n >= 3) swap(1, t.mobility)
  return plan
}

const DAY_SPREAD: Record<number, string[]> = {
  1: ['Wednesday'], 2: ['Monday', 'Thursday'], 3: ['Monday', 'Wednesday', 'Friday'],
  4: ['Monday', 'Tuesday', 'Thursday', 'Friday'], 5: ['Monday', 'Tuesday', 'Wednesday', 'Friday', 'Saturday'],
  6: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  7: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
}
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function pick(pattern: Pattern, equipment: Equipment, level: Level, used: Set<string>, variant: number) {
  const options = EXERCISES.filter((e) => e.pattern === pattern && e.equipment.includes(equipment) && LEVEL_RANK[e.minLevel] <= LEVEL_RANK[level])
  const fresh = options.filter((e) => !used.has(e.id))
  const pool = fresh.length ? fresh : options
  if (!pool.length) return undefined
  // Prefer the most demanding option for the level, rotate on later sessions for variety.
  const sorted = [...pool].sort((a, b) => LEVEL_RANK[b.minLevel] - LEVEL_RANK[a.minLevel])
  return sorted[variant % sorted.length]
}

/** Typical MET values by workout kind (Compendium of Physical Activities ranges). */
export const MET: Record<WorkoutKind, number> = { strength: 5, conditioning: 8, mobility: 2.5 }

export function estimateCalories(kind: WorkoutKind, minutes: number, weightKg: number) {
  return Math.max(1, Math.round(MET[kind] * weightKg * (minutes / 60)))
}

function estimateDuration(exercises: Exercise[]) {
  // ~40 s per set of work plus prescribed rest, plus 8 min warm-up.
  const seconds = exercises.reduce((sum, e) => {
    const minutes = /(\d+)\s*min/.exec(e.reps)
    if (minutes) return sum + Number(minutes[1]) * 60
    return sum + e.sets * (40 + e.restSeconds)
  }, 0)
  return Math.round(seconds / 60 + 8)
}

/** Build a personalised weekly plan from the profile. Deterministic, works offline. */
export function generatePlan(profile: Pick<Profile, 'goal' | 'level' | 'weeklyTarget' | 'equipment' | 'sessionMinutes' | 'weightKg'>): Workout[] {
  const templates = splitFor(profile.goal, profile.weeklyTarget)
  const days = DAY_SPREAD[templates.length]
  const seen = new Map<string, number>()
  return templates.map((tpl, index) => {
    const variant = seen.get(tpl.key) ?? 0
    seen.set(tpl.key, variant + 1)
    const used = new Set<string>()
    let exercises: Exercise[] = []
    tpl.slots.forEach(([pattern, role]) => {
      const ex = pick(pattern, profile.equipment, profile.level, used, variant)
      if (!ex) return
      used.add(ex.id)
      const rx = prescription(profile.goal, profile.level, role)
      exercises.push({ id: ex.id, name: ex.name, sets: rx.sets, reps: rx.reps, restSeconds: rx.rest, category: ex.category, weighted: ex.weighted, notes: ex.notes })
    })
    // Trim accessories to respect the session length.
    while (exercises.length > 3 && estimateDuration(exercises) > profile.sessionMinutes) exercises = exercises.slice(0, -1)
    const duration = Math.min(Math.max(estimateDuration(exercises), 15), Math.max(profile.sessionMinutes, 15))
    const suffix = variant > 0 ? ` ${String.fromCharCode(65 + variant)}` : ''
    return {
      id: `${tpl.key}-${index + 1}`,
      title: `${tpl.title}${suffix}`,
      day: days[index],
      duration,
      calories: estimateCalories(tpl.kind, duration, profile.weightKg),
      difficulty: tpl.kind === 'mobility' ? 'Beginner' : profile.level,
      description: tpl.description,
      kind: tpl.kind,
      exercises,
    }
  })
}

/** Next planned workout: today's if not done yet, otherwise the next upcoming day. */
export function nextWorkout(workouts: Workout[], logs: WorkoutLog[], now = new Date()): Workout | undefined {
  if (!workouts.length) return undefined
  const todayIndex = now.getDay()
  const todayKey = now.toDateString()
  const doneToday = new Set(logs.filter((l) => new Date(l.completedAt).toDateString() === todayKey).map((l) => l.workoutId))
  for (let offset = 0; offset < 7; offset++) {
    const day = WEEKDAYS[(todayIndex + offset) % 7]
    const match = workouts.find((w) => w.day === day && !(offset === 0 && doneToday.has(w.id)))
    if (match) return match
  }
  return workouts.find((w) => !doneToday.has(w.id)) ?? workouts[0]
}

export function parseRepRange(reps: string): { min: number; max: number } | undefined {
  const range = /(\d+)\s*[–-]\s*(\d+)/.exec(reps)
  if (range && !/sec|min/.test(reps)) return { min: Number(range[1]), max: Number(range[2]) }
  const single = /^(\d+)$/.exec(reps.trim())
  if (single) return { min: Number(single[1]), max: Number(single[1]) }
  return undefined
}

/** `message` may use {w} and {inc}: weights in kg passed as wKg / incKg for the UI to format in the user's unit. */
export type Suggestion = { weightKg?: number; reps?: number; message: Msg & { wKg?: number; incKg?: number }; last?: SetEntry[] }

/**
 * Double-progression overload: when every set of the last session reached the top of the
 * rep range, add load (or reps for bodyweight work); if sets fell short of the bottom, hold.
 */
export function overloadSuggestion(exercise: Exercise, logs: WorkoutLog[]): Suggestion | undefined {
  const last = logs.find((l) => l.sets?.some((s) => s.exerciseId === exercise.id && s.done))
  const range = parseRepRange(exercise.reps)
  if (!last || !range) return undefined
  const sets = last.sets!.filter((s) => s.exerciseId === exercise.id && s.done)
  const weights = sets.map((s) => s.weightKg ?? 0)
  const topWeight = Math.max(...weights)
  const reps = sets.map((s) => s.reps ?? 0)
  const allTop = sets.length >= exercise.sets && reps.every((r) => r >= range.max)
  const anyShort = reps.some((r) => r > 0 && r < range.min)
  const lib = EXERCISES.find((e) => e.id === exercise.id)
  const increment = lib?.lower ? 5 : 2.5
  if (exercise.weighted && topWeight > 0) {
    if (allTop) return { weightKg: topWeight + increment, reps: range.min, message: { text: 'All sets hit {max}. Add {inc} and work back up.', params: { max: range.max }, incKg: increment }, last: sets }
    if (anyShort) return { weightKg: topWeight, reps: range.min, message: { text: 'Stay at {w} until every set reaches {min}+.', params: { min: range.min }, wKg: topWeight }, last: sets }
    return { weightKg: topWeight, reps: Math.min(range.max, Math.max(...reps) + 1), message: { text: 'Same load, aim for one more rep per set.' }, last: sets }
  }
  if (allTop) return { reps: range.max + 2, message: { text: 'Top of the range reached — slow the tempo or add 2 reps.' }, last: sets }
  return { reps: Math.min(range.max, Math.max(...reps) + 1), message: { text: 'Aim for one more rep than last time.' }, last: sets }
}

/** Epley estimated one-rep max. */
export const estimate1RM = (weightKg: number, reps: number) => (reps <= 1 ? weightKg : weightKg * (1 + reps / 30))

export function personalRecords(logs: WorkoutLog[], workouts: Workout[]) {
  const names = new Map<string, string>()
  workouts.forEach((w) => w.exercises.forEach((e) => names.set(e.id, e.name)))
  EXERCISES.forEach((e) => { if (!names.has(e.id)) names.set(e.id, e.name) })
  const best = new Map<string, { exerciseId: string; name: string; weightKg: number; reps: number; e1rm: number; date: string }>()
  for (const log of logs) {
    for (const s of log.sets ?? []) {
      if (!s.done || !s.weightKg || !s.reps) continue
      const e1rm = estimate1RM(s.weightKg, s.reps)
      const current = best.get(s.exerciseId)
      if (!current || e1rm > current.e1rm) best.set(s.exerciseId, { exerciseId: s.exerciseId, name: names.get(s.exerciseId) ?? s.exerciseId, weightKg: s.weightKg, reps: s.reps, e1rm, date: log.completedAt })
    }
  }
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm)
}

export function sessionVolume(log: WorkoutLog) {
  return (log.sets ?? []).reduce((sum, s) => sum + (s.done && s.weightKg && s.reps ? s.weightKg * s.reps : 0), 0)
}

/** Validate and normalise a plan coming from the AI or an imported file. */
export function sanitizePlan(input: unknown, profile: Pick<Profile, 'weightKg' | 'level'>): Workout[] | undefined {
  if (!Array.isArray(input) || !input.length || input.length > 7) return undefined
  const kinds: WorkoutKind[] = ['strength', 'conditioning', 'mobility']
  const out: Workout[] = []
  input.forEach((raw, i) => {
    if (!raw || typeof raw !== 'object') return
    const w = raw as Record<string, unknown>
    const exercises = Array.isArray(w.exercises) ? w.exercises : []
    const cleanEx: Exercise[] = exercises.slice(0, 10).flatMap((er, j) => {
      if (!er || typeof er !== 'object') return []
      const e = er as Record<string, unknown>
      const name = String(e.name ?? '').trim().slice(0, 60)
      if (!name) return []
      const lib = EXERCISES.find((x) => x.name.toLowerCase() === name.toLowerCase())
      // Not one of the built-in moves: try the 800+ exercise library (loaded by the caller) for photos and steps.
      const db = lib ? undefined : findDbExerciseByName(name)
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `ex-${j}`
      return [{
        id: lib?.id ?? db?.id ?? slug,
        name,
        sets: clamp(Math.round(Number(e.sets) || 3), 1, 10),
        reps: String(e.reps ?? '10').slice(0, 20),
        restSeconds: clamp(Math.round(Number(e.restSeconds) || 60), 0, 300),
        category: String(e.category ?? lib?.category ?? db?.category ?? 'General').slice(0, 30),
        weighted: typeof e.weighted === 'boolean' ? e.weighted : lib?.weighted ?? db?.weighted ?? false,
        notes: e.notes ? String(e.notes).slice(0, 140) : lib?.notes,
      }]
    })
    if (!cleanEx.length) return
    const kind = kinds.includes(w.kind as WorkoutKind) ? (w.kind as WorkoutKind) : 'strength'
    const duration = clamp(Math.round(Number(w.duration) || estimateDuration(cleanEx)), 10, 150)
    const day = WEEKDAYS.includes(String(w.day)) ? String(w.day) : DAY_SPREAD[Math.min(input.length, 7)][i]
    out.push({
      id: `ai-${i + 1}-${String(w.title ?? 'session').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}`,
      title: String(w.title ?? `Session ${i + 1}`).slice(0, 50),
      day,
      duration,
      calories: estimateCalories(kind, duration, profile.weightKg),
      difficulty: kind === 'mobility' ? 'Beginner' : profile.level,
      description: String(w.description ?? '').slice(0, 200),
      kind,
      exercises: dedupeIds(cleanEx),
    })
  })
  return out.length ? out : undefined
}

function dedupeIds(exercises: Exercise[]) {
  const seen = new Map<string, number>()
  return exercises.map((e) => {
    const n = seen.get(e.id) ?? 0
    seen.set(e.id, n + 1)
    return n ? { ...e, id: `${e.id}-${n + 1}` } : e
  })
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
