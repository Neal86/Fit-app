import { describe, expect, it } from 'vitest'
import { createInitialState, defaultProfile, initialState } from './data'
import { generatePlan, nextWorkout, overloadSuggestion, parseRepRange, sanitizePlan, splitFor } from './lib/training'
import { bmr, dailyTargets } from './lib/nutrition'
import { goalEta, weeklyReport, weightTrend } from './lib/progress'
import { mergeStates, migrate } from './lib/storage'
import { addDays, localDate, startOfWeek } from './lib/dates'
import type { AppState, Profile, WorkoutLog } from './types'

const profile = (patch: Partial<Profile> = {}): Profile => ({ ...defaultProfile, name: 'Test', onboardingComplete: true, ...patch })

describe('initial state', () => {
  it('ships a valid generated starter plan', () => {
    expect(initialState.version).toBe(3)
    expect(initialState.workouts).toHaveLength(defaultProfile.weeklyTarget)
    expect(initialState.workouts.every((w) => w.exercises.length >= 3 && w.duration > 0 && w.calories > 0)).toBe(true)
    expect(initialState.weightHistory).toEqual([])
  })
  it('uses unique ids within each workout', () => {
    for (const w of initialState.workouts) expect(new Set(w.exercises.map((e) => e.id)).size).toBe(w.exercises.length)
    expect(new Set(initialState.workouts.map((w) => w.id)).size).toBe(initialState.workouts.length)
  })
})

describe('plan generator', () => {
  it('produces one session per requested day for every goal and frequency', () => {
    for (const goal of ['Build muscle', 'Lose fat', 'Improve endurance', 'Stay active'] as const) {
      for (let n = 1; n <= 7; n++) {
        expect(splitFor(goal, n)).toHaveLength(n)
        const plan = generatePlan(profile({ goal, weeklyTarget: n }))
        expect(plan).toHaveLength(n)
        expect(new Set(plan.map((w) => w.day)).size).toBe(n)
      }
    }
  })
  it('respects equipment', () => {
    const plan = generatePlan(profile({ equipment: 'bodyweight', level: 'Advanced', weeklyTarget: 4 }))
    const names = plan.flatMap((w) => w.exercises.map((e) => e.name)).join(' ')
    expect(names).not.toMatch(/Barbell|Bench Press|Cable|Lat Pulldown|Leg Press/)
  })
  it('keeps sessions near the requested length', () => {
    const plan = generatePlan(profile({ sessionMinutes: 30, weeklyTarget: 3, level: 'Advanced' }))
    expect(plan.every((w) => w.duration <= 30)).toBe(true)
  })
})

describe('next workout', () => {
  it("picks today's session, then the next one after it is done", () => {
    const plan = generatePlan(profile({ weeklyTarget: 3 })) // Mon / Wed / Fri
    const monday = new Date(2026, 11, 7, 9)
    expect(nextWorkout(plan, [], monday)?.day).toBe('Monday')
    const log: WorkoutLog = { id: 'l', workoutId: plan[0].id, title: '', startedAt: monday.toISOString(), completedAt: monday.toISOString(), duration: 40, calories: 200, completedExerciseIds: [] }
    expect(nextWorkout(plan, [log], monday)?.day).toBe('Wednesday')
    expect(nextWorkout(plan, [], new Date(2026, 11, 8, 9))?.day).toBe('Wednesday')
  })
})

describe('progressive overload', () => {
  const ex = { id: 'db-press', name: 'Dumbbell Bench Press', sets: 3, reps: '8–12', restSeconds: 90, category: 'Chest', weighted: true }
  const logWith = (reps: number[], weightKg = 20): WorkoutLog => ({ id: 'x', workoutId: 'w', title: '', startedAt: '', completedAt: '2026-12-01T10:00:00Z', duration: 40, calories: 0, completedExerciseIds: [], sets: reps.map((r, i) => ({ exerciseId: 'db-press', setIndex: i, weightKg, reps: r, done: true })) })
  it('parses rep ranges', () => {
    expect(parseRepRange('8–12')).toEqual({ min: 8, max: 12 })
    expect(parseRepRange('6')).toEqual({ min: 6, max: 6 })
    expect(parseRepRange('30 sec')).toBeUndefined()
  })
  it('adds load when every set hits the top of the range', () => expect(overloadSuggestion(ex, [logWith([12, 12, 12])])?.weightKg).toBe(22.5))
  it('holds load when sets fall short', () => expect(overloadSuggestion(ex, [logWith([9, 7, 6])])?.weightKg).toBe(20))
  it('returns nothing without history', () => expect(overloadSuggestion(ex, [])).toBeUndefined())
})

describe('nutrition targets', () => {
  const now = new Date(2026, 11, 1)
  it('computes Mifflin–St Jeor correctly', () => {
    // 80 kg, 180 cm, 30 y male: 10*80 + 6.25*180 - 5*30 + 5 = 1780
    expect(bmr({ sex: 'male', weightKg: 80, heightCm: 180, birthYear: 1996 }, now)).toBe(1780)
  })
  it('never goes below the safety floor', () => {
    const t = dailyTargets(profile({ sex: 'female', weightKg: 48, heightCm: 152, birthYear: 1960, activityLevel: 'sedentary', goal: 'Lose fat', calorieAdjustment: -800 }), now)
    expect(t.kcal).toBeGreaterThanOrEqual(1200)
    expect(t.floorApplied).toBe(true)
  })
  it('caps an aggressive dated target at ~1%/week', () => {
    const t = dailyTargets(profile({ weightKg: 90, goal: 'Lose fat', targetWeightKg: 70, targetDate: localDate(new Date(2027, 0, 1)) }), now)
    expect(t.weeklyChangeKg).toBeGreaterThanOrEqual(-0.95)
    expect(t.warnings.length).toBeGreaterThan(0)
  })
  it('macros add up to the calorie target', () => {
    const t = dailyTargets(profile({ goal: 'Build muscle' }), now)
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThan(10)
  })
})

describe('progress analytics', () => {
  it('finds the weight trend slope', () => {
    const end = '2026-12-01'
    const history = Array.from({ length: 15 }, (_, i) => ({ id: String(i), date: addDays(end, i - 14), weightKg: 80 - i * (0.5 / 7) }))
    const trend = weightTrend(history, 21, end)
    expect(trend?.kgPerWeek).toBeCloseTo(-0.5, 1)
    expect(goalEta(78, 75, -0.5, new Date(2026, 11, 1))).toMatchObject({ onTrack: true, weeks: 6 })
  })
  it('builds a weekly report on a calendar week', () => {
    const state: AppState = { ...createInitialState(), profile: profile() }
    const r = weeklyReport(state, new Date(2026, 11, 3))
    expect(r.weekStart).toBe(localDate(startOfWeek(new Date(2026, 11, 3))))
    expect(r.insights.length).toBeGreaterThan(0)
  })
})

describe('storage', () => {
  it('rejects non-Oaki Fit data instead of resetting', () => {
    expect(migrate({ hello: 'world' })).toBeUndefined()
    expect(migrate(null)).toBeUndefined()
  })
  it('migrates v2 backups', () => {
    const v2 = { version: 2, profile: { name: 'Alex', goal: 'Lose fat', level: 'Beginner', weeklyTarget: 3, weightKg: 80, heightCm: 180, birthYear: 1990, unit: 'metric', onboardingComplete: true }, preferences: { reducedMotion: false, soundEnabled: true, remindersEnabled: false }, workouts: initialState.workouts, logs: [], weightHistory: [] }
    const m = migrate(v2)!
    expect(m.version).toBe(3)
    expect(m.profile.goal).toBe('Lose fat')
    expect(m.profile.sex).toBe(defaultProfile.sex)
    expect(m.foodLog).toEqual([])
  })
  it('merges records from two devices and honours deletions', () => {
    const base = createInitialState()
    const food = (id: string) => ({ id, date: '2026-12-01', meal: 'lunch' as const, name: id, kcal: 100, protein: 1, carbs: 1, fat: 1, createdAt: '2026-12-01T00:00:00Z' })
    const a: AppState = { ...base, updatedAt: 10, foodLog: [food('a'), food('shared')] }
    const b: AppState = { ...base, updatedAt: 20, foodLog: [food('b'), food('shared')], deleted: ['a'] }
    const merged = mergeStates(a, b)
    expect(merged.foodLog.map((f) => f.id).sort()).toEqual(['b', 'shared'])
    expect(merged.updatedAt).toBe(20)
  })
})

describe('AI plan sanitising', () => {
  it('cleans and bounds untrusted plan data', () => {
    const plan = sanitizePlan([{ title: 'Upper', day: 'Funday', kind: 'evil', exercises: [{ name: 'Bench Press', sets: 99, reps: '8–10', restSeconds: 9999 }, { name: '' }] }], { weightKg: 70, level: 'Beginner' })!
    expect(plan).toHaveLength(1)
    expect(plan[0].kind).toBe('strength')
    expect(plan[0].exercises).toHaveLength(1)
    expect(plan[0].exercises[0].sets).toBe(10)
    expect(plan[0].exercises[0].restSeconds).toBe(300)
    expect(sanitizePlan('nope', { weightKg: 70, level: 'Beginner' })).toBeUndefined()
  })
})
