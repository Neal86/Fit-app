import { describe, expect, it } from 'vitest'
import { createInitialState, defaultProfile } from './data'
import { adaptWorkout, dailyActions } from './lib/daily'
import { EXERCISES, generatePlan } from './lib/training'
import { dayTargets, lighten } from './lib/coach'

describe('daily actions and session adaptation', () => {
  it('fits actual set and rest budget, preserves original and limits equipment', () => {
    const p = { ...defaultProfile, equipment: 'gym' as const, level: 'Advanced' as const }
    const workout = generatePlan(p)[0]
    const before = JSON.stringify(workout)
    for (const equipment of ['gym','dumbbells','bodyweight'] as const) {
      const result = adaptWorkout(workout,p,15,equipment)
      expect(result.exercises.length).toBeGreaterThan(0)
      expect(result.duration).toBeLessThanOrEqual(15)
      expect(result.exercises.every(e => EXERCISES.find(x => x.id === e.id)?.equipment.includes(equipment))).toBe(true)
      expect(result.exercises.every(e => e.sets >= 1)).toBe(true)
      if(equipment === 'bodyweight') expect(result.exercises.every(e => !e.weighted)).toBe(true)
    }
    expect(JSON.stringify(workout)).toBe(before)
  })
  it('lighter sessions never add sets to a short adapted session', () => {
    expect(lighten(1)).toBe(1)
    expect(lighten(3)).toBe(2)
  })
  it('unknown custom movements are not presented as equipment-compatible', () => {
    const w = generatePlan(defaultProfile)[0]
    w.exercises = [{ ...w.exercises[0], id: 'unknown-custom' }]
    expect(adaptWorkout(w,{...defaultProfile,equipment:'gym'},20,'bodyweight').exercises).toEqual([])
  })
  it('suggests a short restart without subtracting food for missed training', () => {
    const s = createInitialState()
    s.logs = [{id:'l',workoutId:'w',title:'w',startedAt:'2026-12-01T10:00:00',completedAt:'2026-12-01T10:30:00',duration:30,calories:200,completedExerciseIds:[]}]
    const a = dailyActions(s,'2026-12-10')
    expect(a.restart).toBe(true)
    expect(a.targets.kcal).toBe(dayTargets(s,'2026-12-10').kcal)
    expect(a.fuel).toBeUndefined()
    expect(a.recovery).toBeUndefined()
  })
})
