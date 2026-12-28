import { generatePlan } from './lib/training'
import type { AppState, Profile } from './types'

export const defaultProfile: Profile = {
  name: '',
  goal: 'Build muscle',
  level: 'Beginner',
  weeklyTarget: 3,
  sessionMinutes: 45,
  equipment: 'gym',
  sex: 'male',
  activityLevel: 'light',
  weightKg: 72,
  heightCm: 175,
  birthYear: new Date().getFullYear() - 30,
  calorieAdjustment: 0,
  unit: 'metric',
  onboardingComplete: false,
}

export function createInitialState(): AppState {
  return {
    version: 3,
    updatedAt: 0,
    settingsUpdatedAt: 0,
    profile: { ...defaultProfile },
    preferences: { reducedMotion: false, soundEnabled: true, remindersEnabled: false, reminderTime: '18:00', waterTargetMl: 2500, language: 'auto', healthSync: false, theme: 'auto' },
    workouts: generatePlan(defaultProfile),
    planSource: 'starter',
    logs: [],
    weightHistory: [],
    bodyFatHistory: [],
    measurements: [],
    goals: [],
    foodLog: [],
    customFoods: [],
    water: [],
    coachChat: [],
    savedMeals: [],
    checkins: [],
    medLog: [],
    deleted: [],
  }
}

export const initialState: AppState = createInitialState()
