import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkoutLog } from './types'

const native = vi.hoisted(() => ({
  isNative: false,
  isAvailable: vi.fn(async () => ({ available: true })),
  requestWorkoutAccess: vi.fn(async () => ({ granted: true })),
  saveWorkout: vi.fn(async (_r: unknown) => ({ saved: true })),
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => native.isNative },
  registerPlugin: () => ({ isAvailable: native.isAvailable, requestWorkoutAccess: native.requestWorkoutAccess, saveWorkout: native.saveWorkout }),
}))

import { healthActivity, requestWorkoutWrite, shouldWriteWorkouts, toHealthWorkout, writeWorkoutToHealth } from './lib/healthWrite'

const log = (over: Partial<WorkoutLog> = {}): WorkoutLog => ({
  id: 'log-1', workoutId: 'w1', title: 'Upper Body A',
  startedAt: '2026-12-28T16:00:00.000Z', completedAt: '2026-12-28T16:45:00.000Z',
  duration: 45, calories: 312.4, completedExerciseIds: ['bench-press'], ...over,
})

beforeEach(() => {
  native.isNative = false
  native.isAvailable.mockClear(); native.requestWorkoutAccess.mockClear(); native.saveWorkout.mockClear()
  native.isAvailable.mockResolvedValue({ available: true })
  native.saveWorkout.mockResolvedValue({ saved: true })
})

describe('health activity mapping', () => {
  it('uses the workout kind first', () => {
    expect(healthActivity('strength', 'Upper Body A')).toBe('strength')
    expect(healthActivity('mobility', 'Morning flow')).toBe('flexibility')
    expect(healthActivity('hiit', 'Burner')).toBe('hiit')
    expect(healthActivity('cardio', 'Easy run')).toBe('running')
    expect(healthActivity('cardio', 'Zone 2')).toBe('cardio')
  })
  it('falls back to the title', () => {
    expect(healthActivity(undefined, '20 min Tabata')).toBe('hiit')
    expect(healthActivity(undefined, 'Core & Abs')).toBe('core')
    expect(healthActivity(undefined, 'Yoga stretch')).toBe('yoga')
    expect(healthActivity(undefined, 'Full Body B')).toBe('strength')
  })
})

describe('toHealthWorkout', () => {
  it('keeps id, times, rounded calories and the activity', () => {
    expect(toHealthWorkout(log(), 'strength')).toEqual({
      id: 'log-1', activity: 'strength', title: 'Upper Body A',
      startDate: '2026-12-28T16:00:00.000Z', endDate: '2026-12-28T16:45:00.000Z', kcal: 312,
    })
  })
  it('uses active minutes when the session was paused for a long time', () => {
    const r = toHealthWorkout(log({ completedAt: '2026-12-28T19:00:00.000Z', duration: 40 }))
    expect(r?.endDate).toBe('2026-12-28T16:40:00.000Z')
  })
  it('rejects broken dates and clamps calories', () => {
    expect(toHealthWorkout(log({ startedAt: 'nope' }))).toBeUndefined()
    expect(toHealthWorkout(log({ calories: -5 }))?.kcal).toBe(0)
    expect(toHealthWorkout(log({ calories: Number.NaN }))?.kcal).toBe(0)
  })
})

describe('preference', () => {
  it('writes only when health sync is on and the user did not turn writing off', () => {
    expect(shouldWriteWorkouts({ healthSync: false })).toBe(false)
    expect(shouldWriteWorkouts({ healthSync: true })).toBe(true)
    expect(shouldWriteWorkouts({ healthSync: true, healthWriteWorkouts: false })).toBe(false)
  })
})

describe('writeWorkoutToHealth', () => {
  it('does nothing on the web', async () => {
    expect(await writeWorkoutToHealth(log())).toBe(false)
    expect(await requestWorkoutWrite()).toBe(false)
    expect(native.saveWorkout).not.toHaveBeenCalled()
  })
  it('saves the mapped record on a device', async () => {
    native.isNative = true
    expect(await writeWorkoutToHealth(log(), 'hiit')).toBe(true)
    expect(native.saveWorkout).toHaveBeenCalledWith(expect.objectContaining({ id: 'log-1', activity: 'hiit', kcal: 312 }))
  })
  it('never throws when the native write fails or health is unavailable', async () => {
    native.isNative = true
    native.saveWorkout.mockRejectedValueOnce(new Error('denied'))
    expect(await writeWorkoutToHealth(log())).toBe(false)
    native.isAvailable.mockResolvedValueOnce({ available: false })
    expect(await writeWorkoutToHealth(log())).toBe(false)
    expect(native.saveWorkout).toHaveBeenCalledTimes(1)
  })
})
