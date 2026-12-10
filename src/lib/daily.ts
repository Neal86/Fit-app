import type { AppState, Equipment, Profile, Workout } from '../types'
import { dayTargets, readiness, recentFueling } from './coach'
import { dayTotals } from './nutrition'
import { EXERCISES, estimateCalories, nextWorkout } from './training'
import { daysBetween, localDate, parseLocal } from './dates'

/** Adapt a copy only. The weekly plan and previous session history stay intact. */
export function adaptWorkout(workout: Workout, profile: Profile, minutes: number, equipment: Equipment): Workout {
  const budget = Math.max(15, Math.min(90, Number.isFinite(minutes) ? minutes : profile.sessionMinutes))
  const ranks = { Beginner: 0, Intermediate: 1, Advanced: 2 }
  const used = new Set<string>()
  let exercises = workout.exercises.flatMap(ex => {
    const source = EXERCISES.find(e => e.id === ex.id.replace(/-\d+$/, ''))
    const allowed = EXERCISES.filter(e => e.equipment.includes(equipment) && ranks[e.minLevel] <= ranks[profile.level])
    const match = source && allowed.find(e => e.id === source.id && !used.has(e.id)) ||
      (source && allowed.find(e => e.pattern === source.pattern && !used.has(e.id)))
    // Unknown custom/AI exercises cannot be promised compatible with a different setting.
    if (!match) return equipment === profile.equipment ? [{ ...ex }] : []
    used.add(match.id)
    return [{ ...ex, id: match.id, name: match.name, category: match.category, notes: match.notes,
      weighted: equipment !== 'bodyweight' && match.weighted }]
  })
  const duration = () => 5 + exercises.reduce((n, e) => {
    const timed = /(\d+)\s*min/.exec(e.reps)
    return n + (timed ? Number(timed[1]) : e.sets * (40 + e.restSeconds) / 60)
  }, 0)
  while (duration() > budget && exercises.some(e => e.sets > 1)) {
    const i = exercises.map(e => e.sets).lastIndexOf(Math.max(...exercises.map(e => e.sets)))
    exercises[i] = { ...exercises[i], sets: exercises[i].sets - 1 }
  }
  while (duration() > budget && exercises.length) exercises = exercises.slice(0, -1)
  const actual = Math.ceil(duration())
  return { ...workout, exercises, duration: actual, calories: estimateCalories(workout.kind ?? 'strength', actual, profile.weightKg) }
}

export function dailyActions(state: AppState, date: string) {
  const targets = dayTargets(state, date)
  const eaten = dayTotals(state.foodLog, date)
  const recovery = readiness(state, date)
  const fuel = recentFueling(state, date)
  const last = state.logs.map(l => localDate(new Date(l.completedAt))).sort().at(-1)
  const gap = last ? daysBetween(last, date) : 0
  return { targets, eaten, recovery, fuel, gap, restart: gap >= 5,
    workout: nextWorkout(state.workouts, state.logs, parseLocal(date)),
    done: state.logs.some(l => localDate(new Date(l.completedAt)) === date),
    proteinLeft: Math.max(0, Math.round(targets.protein - eaten.protein)),
    waterLeft: Math.max(0, state.preferences.waterTargetMl - state.water.filter(w => w.date === date).reduce((a, w) => a + w.ml, 0)) }
}
