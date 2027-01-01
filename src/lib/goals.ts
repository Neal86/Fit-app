import type { AppState, PersonalGoal } from '../types'
import { localDate, today } from './dates'
import { translate, type Lang } from '../i18n'

export function bmi(weightKg: number, heightCm: number): number | undefined {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) return undefined
  return weightKg / (heightCm / 100) ** 2
}
export function workoutCount(state: AppState) {
  return new Set(state.logs.filter(l => l.duration >= 1 && (l.completedExerciseIds.length || l.sets?.some(s => s.done))).map(l => l.id)).size
}
export function currentGoalValue(state: AppState, kind: PersonalGoal['kind']) {
  const weights = state.weightHistory.filter(w => w.date <= today() && Number.isFinite(w.weightKg) && w.weightKg > 0).sort((a,b) => a.date.localeCompare(b.date))
  const weight = weights.at(-1)?.weightKg ?? state.profile.weightKg
  if (kind === 'weight') return weight
  if (kind === 'bmi') return bmi(weight, state.profile.heightCm)
  if (kind === 'workouts') return workoutCount(state)
  if (kind === 'waist') {
    return state.measurements.filter(w => w.kind === 'waist' && w.date <= today() && w.cm >= 10 && w.cm <= 300)
      .sort((a,b) => a.date.localeCompare(b.date)).at(-1)?.cm
  }
  return state.bodyFatHistory.filter(w => w.date <= today() && Number.isFinite(w.percent) && w.percent > 0 && w.percent < 100).sort((a,b) => a.date.localeCompare(b.date)).at(-1)?.percent
}
export function validGoal(g: PersonalGoal) {
  return ['weight','bmi','bodyFat','workouts','waist'].includes(g.kind) && Number.isFinite(g.start) && Number.isFinite(g.target) && g.target !== g.start &&
    g.target > 0 && (g.kind !== 'bodyFat' || g.target < 100) && (g.kind !== 'bmi' || !!g.heightCm && g.heightCm > 0) &&
    (g.kind !== 'waist' || g.start >= 10 && g.start <= 300 && g.target >= 10 && g.target <= 300) &&
    (g.kind !== 'workouts' || Number.isInteger(g.target) && g.target > g.start)
}
export function goalResult(state: AppState, goal: PersonalGoal, asOf = today()) {
  if (!validGoal(goal)) return undefined
  let points: { date: string; value: number; source: string }[]
  if (goal.kind === 'bodyFat') points = state.bodyFatHistory.filter(x => x.percent > 0 && x.percent < 100 && ['manual','device'].includes(x.source)).map(x => ({ date:x.date,value:x.percent,source:x.source === 'device' ? 'device' : 'manual' }))
  else if (goal.kind === 'waist') {
    points = state.measurements.filter(x => x.kind === 'waist' && x.cm >= 10 && x.cm <= 300)
      .map(x => ({ date:x.date,value:x.cm,source:'manual' }))
  } else if (goal.kind === 'workouts') {
    const seen = new Set<string>()
    points = state.logs.filter(l => l.duration >= 1 && (l.completedExerciseIds.length || l.sets?.some(s => s.done))).sort((a,b) => a.completedAt.localeCompare(b.completedAt)).flatMap(l => {
      if(seen.has(l.id)) return [];seen.add(l.id)
      return [{ date:localDate(new Date(l.completedAt)),value:seen.size,source:'logged' }]
    })
  } else points = state.weightHistory.map(x => ({ date:x.date,value:goal.kind === 'bmi' ? bmi(x.weightKg, goal.heightCm ?? 0) ?? NaN : x.weightKg,source:x.source === 'health' ? 'device' : 'manual' }))
  points = points.filter(p => Number.isFinite(p.value) && p.value > 0 && p.date >= goal.started && p.date <= asOf).sort((a,b) => a.date.localeCompare(b.date))
  const increasing = goal.target > goal.start
  const achieved = points.find(p => increasing ? p.value >= goal.target : p.value <= goal.target)
  const latest = points.at(-1)?.value ?? goal.start
  return { goal, achieved, history: points, points: achieved ? points.filter(p => p.date <= achieved.date) : points, current:latest,
    progress: Math.max(0, Math.min(100, (latest-goal.start)/(goal.target-goal.start)*100)) }
}
export function allGoals(state: AppState): PersonalGoal[] {
  const result = [...state.goals]
  const first = [...state.weightHistory].sort((a,b) => a.date.localeCompare(b.date))[0]
  const target = state.profile.targetWeightKg
  if (first && target && target !== first.weightKg && !result.some(g => g.kind === 'weight')) result.unshift({id:'profile-weight-goal',kind:'weight',start:first.weightKg,target,started:first.date})
  return result
}
export type GoalResult = NonNullable<ReturnType<typeof goalResult>>
export type CardOptions = { values: boolean; chart: boolean; elapsed: boolean; photo?: string }
export function cardLines(result: GoalResult, options: CardOptions, zhOrLang: boolean | Lang, imperial = false) {
  const l: Lang = typeof zhOrLang === 'boolean' ? (zhOrLang ? 'zh' : 'en') : zhOrLang
  const { goal, achieved } = result
  if (!achieved) throw new Error('Goal not achieved')
  const name = ({ weight:translate(l,'Weight goal achieved'),bmi:translate(l,'BMI goal achieved'),bodyFat:translate(l,'Body fat goal achieved'),workouts:translate(l,'Training goal achieved'),waist:translate(l,'Waist goal achieved') })[goal.kind]
  const format = (n:number) => goal.kind === 'workouts' ? String(n) : (goal.kind === 'weight' && imperial ? n*2.2046226218 : goal.kind === 'waist' && imperial ? n/2.54 : n).toFixed(1)
  const unit = goal.kind === 'weight' ? (imperial?'lb':'kg') : goal.kind === 'waist' ? (imperial?'in':'cm') : goal.kind === 'bodyFat' ? '%' : goal.kind === 'workouts' ? translate(l,'workouts') : 'BMI'
  const days = Math.max(1, Math.round((Date.parse(achieved.date)-Date.parse(goal.started))/86400000)+1)
  return { title: options.values ? name : translate(l,'I reached my personal goal'),
    detail: options.values ? `${format(goal.start)} → ${format(achieved.value)} ${unit}` : translate(l,'Every step counts'),
    elapsed: options.elapsed ? translate(l, days === 1 ? '{n} day since setting this goal' : '{n} days since setting this goal', { n: days }) : '',
    source: options.values ? goal.kind === 'bmi' ? translate(l,'Calculated from logged weight and goal-start height; BMI ≠ body fat') : achieved.source === 'device' ? translate(l,'Source: device reading (entered/imported)') : translate(l,'Source: user logs') : '' }
}
