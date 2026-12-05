import { describe, expect, it } from 'vitest'
import { createInitialState, defaultProfile } from './data'
import { dayTargets, isTrainingDay, proactiveInsights, readiness, stalledExercises, weekReview } from './lib/coach'
import { dailyTargets } from './lib/nutrition'
import { toCsv } from './lib/csv'
import { dailyRecovery } from './lib/health'
import { addDays, localDate, parseLocal, startOfWeek } from './lib/dates'
import { generatePlan } from './lib/training'
import type { AppState, FoodEntry, Profile, WorkoutLog } from './types'

const state = (patch: Partial<Profile> = {}, extra: Partial<AppState> = {}): AppState => {
  const profile = { ...defaultProfile, name: 'T', onboardingComplete: true, ...patch }
  return { ...createInitialState(), profile, workouts: generatePlan(profile), ...extra }
}
const monday = localDate(startOfWeek(new Date(2026, 10, 18)))
const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
const food = (date: string, kcal: number, protein: number): FoodEntry => ({ id: `${date}-${kcal}`, date, meal: 'lunch', name: 'x', kcal, protein, carbs: 0, fat: 0, createdAt: `${date}T12:00:00Z` })
const log = (date: string, sets: WorkoutLog['sets'] = []): WorkoutLog => ({ id: `l${date}${Math.random()}`, workoutId: 'w', title: 'A', startedAt: `${date}T10:00:00`, completedAt: `${date}T11:00:00`, duration: 45, calories: 300, completedExerciseIds: [], sets })

describe('calorie cycling', () => {
  it('keeps the weekly total equal to the base target', () => {
    const s = state({ weeklyTarget: 3 })
    const base = dailyTargets(s.profile, parseLocal(monday)).kcal
    const days = week.map((d) => dayTargets(s, d))
    expect(days.filter((d) => d.trainingDay)).toHaveLength(3)
    const total = days.reduce((sum, d) => sum + d.kcal, 0)
    expect(Math.abs(total - base * 7)).toBeLessThanOrEqual(70)
    const train = days.find((d) => d.trainingDay)!
    const rest = days.find((d) => !d.trainingDay)!
    expect(train.kcal).toBeGreaterThan(base)
    expect(rest.kcal).toBeLessThan(base)
    expect(train.carbs - rest.carbs).toBeGreaterThan(0)
  })
  it('never pushes rest days below the safety floor', () => {
    const s = state({ sex: 'female', weightKg: 50, heightCm: 155, goal: 'Lose fat', weeklyTarget: 5, activityLevel: 'sedentary' })
    for (const d of week) expect(dayTargets(s, d).kcal).toBeGreaterThanOrEqual(1200)
  })
  it('can be turned off', () => {
    const s = state({ cycleCalories: false })
    expect(week.every((d) => dayTargets(s, d).cycleKcal === 0)).toBe(true)
  })
  it('counts an unplanned logged workout as a training day', () => {
    const s = state({ weeklyTarget: 1 })
    const rest = week.find((d) => !isTrainingDay(s, d))!
    expect(isTrainingDay({ ...s, logs: [log(rest)] }, rest)).toBe(true)
  })
})

describe('GLP-1 mode', () => {
  it('raises protein for non-cutting goals and warns about dosing', () => {
    const normal = dailyTargets({ ...defaultProfile, goal: 'Stay active' })
    const glp = dailyTargets({ ...defaultProfile, goal: 'Stay active', glp1: true })
    expect(glp.protein).toBeGreaterThan(normal.protein)
    expect(glp.warnings.some((w) => w.text.includes('GLP-1'))).toBe(true)
  })
})

describe('readiness', () => {
  it('is unknown without any signal, and low after a bad check-in', () => {
    const d = week[2]
    expect(readiness(state(), d)).toBeUndefined()
    const bad = readiness(state({}, { checkins: [{ id: 'c', date: d, sleep: 1, energy: 1, soreness: 1 }] }), d)!
    expect(bad.level).toBe('red')
    expect(bad.reasons.length).toBeGreaterThanOrEqual(3)
    const good = readiness(state({}, { checkins: [{ id: 'c', date: d, sleep: 3, energy: 3, soreness: 3 }] }), d)!
    expect(good.level).toBe('green')
  })
  it('uses sleep and HRV against the personal baseline', () => {
    const d = week[6]
    const past = Array.from({ length: 10 }, (_, i) => ({ date: addDays(d, -(i + 1)), sleepMin: 450, hrv: 60, restingHr: 55 }))
    const r = readiness(state({}, { healthDaily: [...past, { date: d, sleepMin: 300, hrv: 40, restingHr: 64 }] }), d)!
    expect(r.level).toBe('red')
    expect(r.reasons.map((m) => m.text).join(' ')).toMatch(/sleep|variability|Resting/)
  })
  it('flags under-fuelling', () => {
    const d = week[4]
    const s = state({}, { checkins: [{ id: 'c', date: d, sleep: 2, energy: 2, soreness: 2 }], foodLog: [food(addDays(d, -1), 800, 40), food(addDays(d, -2), 900, 45)] })
    expect(readiness(s, d)!.reasons.some((m) => m.text.includes('calorie target'))).toBe(true)
  })
})

describe('proactive insights', () => {
  it('detects a stalled lift and a training gap', () => {
    const sets = (kg: number) => [{ exerciseId: 'bench', setIndex: 0, weightKg: kg, reps: 8, done: true }]
    const logs = [log('2026-11-10', sets(60)), log('2026-11-07', sets(60)), log('2026-11-04', sets(60)), log('2026-11-01', sets(60))]
    const s = state({ weeklyTarget: 3 }, { logs })
    expect(stalledExercises(s)).toEqual(['bench'])
    const ids = proactiveInsights(s, new Date(2026, 10, 18, 9)).map((i) => i.id.split(':')[0])
    expect(ids).toContain('gap')
    expect(ids).toContain('stall')
  })
  it('hides dismissed cards', () => {
    const s = state({ targetWeightKg: 70 })
    const now = new Date(2026, 10, 18, 9)
    const first = proactiveInsights(s, now)
    expect(first.some((i) => i.id.startsWith('weigh:'))).toBe(true)
    const dismissed = { ...s, preferences: { ...s.preferences, dismissedInsights: first.map((i) => i.id) } }
    expect(proactiveInsights(dismissed, now)).toEqual([])
  })
})

describe('weekly review', () => {
  it('summarises training, food and weight with next steps', () => {
    const s = state({ weeklyTarget: 3 }, {
      logs: [log(week[0]), log(week[2])],
      foodLog: week.slice(0, 5).map((d) => food(d, 2300, 140)),
      weightHistory: [{ id: 'a', date: addDays(monday, -3), weightKg: 80 }, { id: 'b', date: week[3], weightKg: 79.5 }],
    })
    const r = weekReview(s, monday)
    expect(r.sessions).toBe(2)
    expect(r.daysLogged).toBe(5)
    expect(r.weightAvg).toBe(79.5)
    expect(r.prevWeightAvg).toBe(80)
    expect(r.days).toHaveLength(7)
    expect(r.next.length).toBeGreaterThan(0)
    expect(r.score).toBeGreaterThan(0)
    expect(r.score).toBeLessThanOrEqual(100)
  })
})

describe('exports and health parsing', () => {
  it('writes CSV with escaping and formula protection', () => {
    const s = state({}, { foodLog: [{ ...food('2026-11-02', 300, 20), name: '=HYPERLINK("x"), 宫保鸡丁' }] })
    const csv = toCsv(s, 'food')
    expect(csv.split('\n')[0]).toBe('date,meal,food,grams,kcal,protein_g,carbs_g,fat_g,source')
    expect(csv).toContain(`"'=HYPERLINK(""x""), 宫保鸡丁"`)
  })
  it('merges overlapping sleep samples per wake-up day', () => {
    const days = dailyRecovery([
      { startDate: '2026-11-01T23:00:00', endDate: '2026-11-02T03:00:00', value: 0, sleepState: 'light' },
      { startDate: '2026-11-02T02:00:00', endDate: '2026-11-02T06:30:00', value: 0, sleepState: 'deep' },
      { startDate: '2026-11-01T22:30:00', endDate: '2026-11-02T07:00:00', value: 0, sleepState: 'inBed' },
    ], [{ startDate: '2026-11-02T08:00:00', endDate: '2026-11-02T08:00:00', value: 54 }], [{ startDate: '2026-11-02T05:00:00', endDate: '2026-11-02T05:00:00', value: 62 }])
    expect(days).toEqual([{ date: '2026-11-02', sleepMin: 450, restingHr: 54, hrv: 62 }])
  })
})
