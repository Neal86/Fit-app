import type { ActivityLevel, FoodEntry, Goal, Profile } from '../types'
import type { Msg } from '../i18n'

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 }
export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sedentary: 'Mostly sitting',
  light: 'Lightly active',
  moderate: 'On my feet a lot',
  active: 'Physical job',
}

/** Absolute daily calorie floors used as a safety guardrail. */
export const CALORIE_FLOOR = { male: 1500, female: 1200 } as const

export const ageFromBirthYear = (birthYear: number, now = new Date()) => Math.max(13, now.getFullYear() - birthYear)

/** Mifflin–St Jeor resting metabolic rate. */
export function bmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'birthYear'>, now = new Date()) {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * ageFromBirthYear(p.birthYear, now)
  return Math.round(base + (p.sex === 'male' ? 5 : -161))
}

/** Daily energy expenditure: resting rate times an activity factor that includes planned training. */
export function tdee(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'birthYear' | 'activityLevel'>, now = new Date()) {
  return Math.round(bmr(p, now) * ACTIVITY_FACTOR[p.activityLevel])
}

const GOAL_ADJUST: Record<Goal, number> = { 'Lose fat': -0.2, 'Build muscle': 0.1, 'Improve endurance': 0.05, 'Stay active': 0 }

export type Targets = {
  kcal: number
  protein: number
  carbs: number
  fat: number
  tdee: number
  bmr: number
  floorApplied: boolean
  weeklyChangeKg: number
  warnings: Msg[]
}

/** Reference weight for protein: avoid inflated targets at high BMI. */
export function referenceWeight(p: Pick<Profile, 'weightKg' | 'heightCm'>) {
  const bmi = p.weightKg / (p.heightCm / 100) ** 2
  return bmi > 30 ? 25 * (p.heightCm / 100) ** 2 : p.weightKg
}

export function dailyTargets(p: Profile, now = new Date()): Targets {
  const warnings: Msg[] = []
  const restRate = bmr(p, now)
  const maintenance = tdee(p, now)
  let kcal = maintenance * (1 + GOAL_ADJUST[p.goal])

  // A dated target overrides the default surplus/deficit, within safe bounds.
  if (p.targetWeightKg && p.targetDate) {
    const weeks = (new Date(p.targetDate).getTime() - now.getTime()) / (7 * 86400000)
    const delta = p.targetWeightKg - p.weightKg
    if (weeks > 0.5 && Math.abs(delta) >= 0.5) {
      const maxLoss = p.weightKg * 0.01
      const maxGain = p.weightKg * 0.005
      let weekly = delta / weeks
      if (weekly < -maxLoss) { warnings.push({ text: 'Losing {kg} kg by your date needs more than 1% of body weight per week. The plan uses a safer pace, so expect it to take longer.', params: { kg: Math.abs(delta).toFixed(1) } }); weekly = -maxLoss }
      if (weekly > maxGain) { warnings.push({ text: 'Gaining that fast mostly adds fat. The plan uses a lean-gain pace of about 0.5% of body weight per week.' }); weekly = maxGain }
      kcal = maintenance + (weekly * 7700) / 7
    }
  }

  kcal += p.calorieAdjustment
  const floor = Math.max(CALORIE_FLOOR[p.sex], restRate)
  let floorApplied = false
  if (kcal < floor) { kcal = floor; floorApplied = true; warnings.push({ text: 'Your calorie target is set to a safe minimum. Eating less than this is not recommended without medical supervision.' }) }
  kcal = Math.round(kcal / 10) * 10

  const ref = referenceWeight(p)
  let proteinPerKg = p.goal === 'Lose fat' ? 2.0 : p.goal === 'Build muscle' ? 1.8 : 1.4
  // GLP-1 users eat less and risk losing muscle: protein comes first.
  if (p.glp1) {
    proteinPerKg = Math.max(proteinPerKg, 1.6)
    warnings.push({ text: 'GLP-1 mode: protein is set higher to protect muscle, and the target is a ceiling, not a quota. Follow your prescriber on eating and dosing.' })
  }
  const protein = Math.round(ref * proteinPerKg)
  const fat = Math.round(Math.max(0.8 * ref, (kcal * 0.25) / 9))
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  const weeklyChangeKg = Math.round((((kcal - maintenance) * 7) / 7700) * 100) / 100
  return { kcal, protein, carbs, fat, tdee: maintenance, bmr: restRate, floorApplied, weeklyChangeKg, warnings }
}

export type Totals = { kcal: number; protein: number; carbs: number; fat: number }
export const emptyTotals = (): Totals => ({ kcal: 0, protein: 0, carbs: 0, fat: 0 })

export function sumFoods(entries: FoodEntry[]): Totals {
  return entries.reduce((t, e) => ({ kcal: t.kcal + e.kcal, protein: t.protein + e.protein, carbs: t.carbs + e.carbs, fat: t.fat + e.fat }), emptyTotals())
}

export function dayTotals(foodLog: FoodEntry[], date: string) {
  return sumFoods(foodLog.filter((f) => f.date === date))
}

/** Scale a per-100 g food to a portion. */
export function scaleFood(per100: Totals, grams: number): Totals {
  const f = grams / 100
  return { kcal: Math.round(per100.kcal * f), protein: round1(per100.protein * f), carbs: round1(per100.carbs * f), fat: round1(per100.fat * f) }
}

export const round1 = (n: number) => Math.round(n * 10) / 10

/** Calories implied by macros; used to sanity-check AI or barcode data. */
export const macroKcal = (t: Pick<Totals, 'protein' | 'carbs' | 'fat'>) => t.protein * 4 + t.carbs * 4 + t.fat * 9
