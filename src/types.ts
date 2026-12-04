export type Goal = 'Build muscle' | 'Lose fat' | 'Improve endurance' | 'Stay active'
export type Level = 'Beginner' | 'Intermediate' | 'Advanced'
export type Sex = 'male' | 'female'
export type Equipment = 'gym' | 'dumbbells' | 'bodyweight'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active'
export type Unit = 'metric' | 'imperial'
export type WorkoutKind = 'strength' | 'conditioning' | 'mobility'
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type Exercise = {
  id: string
  name: string
  sets: number
  reps: string
  restSeconds: number
  category: string
  /** Whether the exercise is normally loaded with external weight. */
  weighted?: boolean
  notes?: string
}

export type Workout = {
  id: string
  title: string
  day: string
  duration: number
  /** Planned calories for a ~70 kg person; the UI re-estimates from body weight. */
  calories: number
  difficulty: Level
  description: string
  kind?: WorkoutKind
  exercises: Exercise[]
}

export type SetEntry = {
  exerciseId: string
  setIndex: number
  weightKg?: number
  reps?: number
  rpe?: number
  done: boolean
}

export type WorkoutLog = {
  id: string
  workoutId: string
  title: string
  startedAt: string
  completedAt: string
  duration: number
  calories: number
  completedExerciseIds: string[]
  sets?: SetEntry[]
  notes?: string
}

export type ActiveSession = {
  workoutId: string
  startedAt: number
  pausedMs: number
  pausedAt?: number
  sets: SetEntry[]
  notes: string
  restEndsAt?: number
}

export type WeightEntry = { id: string; date: string; weightKg: number }

export type FoodEntry = {
  id: string
  date: string
  meal: Meal
  name: string
  grams?: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  source?: 'library' | 'ai' | 'photo' | 'barcode' | 'manual'
  createdAt: string
}

export type CustomFood = {
  id: string
  name: string
  servingLabel: string
  servingGrams?: number
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export type WaterEntry = { id: string; date: string; ml: number }

export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; createdAt: string }

export type Profile = {
  name: string
  goal: Goal
  level: Level
  weeklyTarget: number
  sessionMinutes: number
  equipment: Equipment
  sex: Sex
  activityLevel: ActivityLevel
  weightKg: number
  heightCm: number
  birthYear: number
  targetWeightKg?: number
  targetDate?: string
  /** Coach-applied or manual adjustment to the daily calorie target. */
  calorieAdjustment: number
  unit: Unit
  onboardingComplete: boolean
}

export type Preferences = {
  reducedMotion: boolean
  soundEnabled: boolean
  remindersEnabled: boolean
  reminderTime: string
  waterTargetMl: number
}

export type AppState = {
  version: 3
  /** ms epoch of the last local change; used to resolve sync conflicts. */
  updatedAt: number
  profile: Profile
  preferences: Preferences
  workouts: Workout[]
  planSource: 'starter' | 'generated' | 'ai'
  logs: WorkoutLog[]
  weightHistory: WeightEntry[]
  foodLog: FoodEntry[]
  customFoods: CustomFood[]
  water: WaterEntry[]
  coachChat: ChatMessage[]
  activeSession?: ActiveSession
  /** Ids of deleted records, so a sync merge does not bring them back. */
  deleted: string[]
}
