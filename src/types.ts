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
  light?: boolean
}

export type ActiveSession = {
  workoutSnapshot?: Workout
  workoutId: string
  startedAt: number
  pausedMs: number
  pausedAt?: number
  sets: SetEntry[]
  notes: string
  restEndsAt?: number
  /** Lighter version chosen because recovery looked low. */
  light?: boolean
}

export type WeightEntry = { id: string; date: string; weightKg: number; source?: 'health' }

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
  /** Chinese display name for built-in foods. */
  zh?: string
  servingLabel: string
  servingGrams?: number
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** A meal the user saved to log again in one tap. */
export type SavedMeal = { id: string; name: string; items: { name: string; grams?: number; kcal: number; protein: number; carbs: number; fat: number }[]; createdAt: string }

/** Daily how-do-you-feel check-in, 1 (poor) – 3 (great). Soreness: 1 = very sore, 3 = fresh. */
export type Checkin = { id: string; date: string; sleep: 1 | 2 | 3; energy: 1 | 2 | 3; soreness: 1 | 2 | 3 }

/** Recovery data read from the health app (device only, not synced). */
export type HealthDay = { date: string; sleepMin?: number; restingHr?: number; hrv?: number }

export type MedDose = { id: string; date: string; medication: 'semaglutide' | 'tirzepatide' | 'liraglutide' | 'other'; doseMg: number; site?: 'abdomen' | 'thigh' | 'arm'; sideEffects?: string[]; note?: string; createdAt: string }

export type WaterEntry = { id: string; date: string; ml: number }

export type CoachAction = 'training' | 'short-workout' | 'food-log' | 'review' | 'shared-space'
export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; createdAt: string; actions?: CoachAction[] }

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
  /** More food on training days, less on rest days (same weekly total). Default on. */
  cycleCalories?: boolean
  /** Uses a GLP-1 medication: protein-first targets and muscle-preserving guidance. */
  glp1?: boolean
  unit: Unit
  onboardingComplete: boolean
}

export type Preferences = {
  reducedMotion: boolean
  soundEnabled: boolean
  remindersEnabled: boolean
  reminderTime: string
  waterTargetMl: number
  /** Interface language; 'auto' follows the device. */
  language: Language
  /** Import weight and steps from Apple Health / Health Connect (native apps). */
  healthSync: boolean
  /** Save finished workouts to Apple Health / Health Connect (on by default while healthSync is on). */
  healthWriteWorkouts?: boolean
  watchCompanion?: boolean
  theme: Theme
  /** Dismissed the getting-started checklist on Today. */
  checklistDismissed?: boolean
  /** Already shown the Pro offer after onboarding. */
  proOfferSeen?: boolean
  /** Coach cards the user dismissed (ids include the week or day they apply to). */
  dismissedInsights?: string[]
  /** Show the GLP-1 medication log on Progress. */
  glp1Enabled?: boolean
}

export type Theme = 'auto' | 'light' | 'dark'

export type Language = 'auto' | 'en' | 'zh' | 'es'

export type BodyFatEntry = { id: string; date: string; percent: number; source: 'manual' | 'device'; device?: string }
export type Measurement = { id: string; date: string; kind: 'waist' | 'hip' | 'chest' | 'upperArm' | 'thigh'; cm: number }
export type PersonalGoal = { id: string; kind: 'weight' | 'bmi' | 'bodyFat' | 'workouts'; start: number; target: number; started: string; heightCm?: number }

export type AppState = {
  version: 3
  /** ms epoch of the last local change; used to resolve sync conflicts. */
  updatedAt: number
  /** ms epoch of the last change to profile, preferences or plan (sync: last writer wins). */
  settingsUpdatedAt?: number
  profile: Profile
  preferences: Preferences
  workouts: Workout[]
  planSource: 'starter' | 'generated' | 'ai'
  logs: WorkoutLog[]
  weightHistory: WeightEntry[]
  bodyFatHistory: BodyFatEntry[]
  measurements: Measurement[]
  goals: PersonalGoal[]
  foodLog: FoodEntry[]
  customFoods: CustomFood[]
  water: WaterEntry[]
  coachChat: ChatMessage[]
  savedMeals: SavedMeal[]
  checkins: Checkin[]
  medLog: MedDose[]
  activeSession?: ActiveSession
  /** Ids of deleted records, so a backup merge does not bring them back. */
  deleted: string[]
  /** Latest step counts read from the health app (device only, not synced). */
  healthSteps?: { date: string; steps: number }[]
  healthDaily?: HealthDay[]
}
