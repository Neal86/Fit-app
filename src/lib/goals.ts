import type { AppState, PersonalGoal } from '../types'
import { localDate, today } from './dates'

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
  return state.bodyFatHistory.filter(w => w.date <= today() && Number.isFinite(w.percent) && w.percent > 0 && w.percent < 100).sort((a,b) => a.date.localeCompare(b.date)).at(-1)?.percent
}
export function validGoal(g: PersonalGoal) {
  return ['weight','bmi','bodyFat','workouts'].includes(g.kind) && Number.isFinite(g.start) && Number.isFinite(g.target) && g.target !== g.start &&
    g.target > 0 && (g.kind !== 'bodyFat' || g.target < 100) && (g.kind !== 'bmi' || !!g.heightCm && g.heightCm > 0) &&
    (g.kind !== 'workouts' || Number.isInteger(g.target) && g.target > g.start)
}
export function goalResult(state: AppState, goal: PersonalGoal, asOf = today()) {
  if (!validGoal(goal)) return undefined
  let points: { date: string; value: number; source: string }[]
  if (goal.kind === 'bodyFat') points = state.bodyFatHistory.filter(x => x.percent > 0 && x.percent < 100 && ['manual','device'].includes(x.source)).map(x => ({ date:x.date,value:x.percent,source:x.source === 'device' ? 'device' : 'manual' }))
  else if (goal.kind === 'workouts') {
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
  return { goal, achieved, points: achieved ? points.filter(p => p.date <= achieved.date) : points, current:latest,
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
export function cardLines(result: GoalResult, options: CardOptions, zh: boolean, imperial = false) {
  const { goal, achieved } = result
  if (!achieved) throw new Error('Goal not achieved')
  const name = ({ weight:zh?'体重目标达成':'Weight goal achieved',bmi:zh?'BMI 目标达成':'BMI goal achieved',bodyFat:zh?'体脂率目标达成':'Body fat goal achieved',workouts:zh?'训练目标达成':'Training goal achieved' })[goal.kind]
  const format = (n:number) => goal.kind === 'workouts' ? String(n) : (goal.kind === 'weight' && imperial ? n*2.2046226218 : n).toFixed(1)
  const unit = goal.kind === 'weight' ? (imperial?'lb':'kg') : goal.kind === 'bodyFat' ? '%' : goal.kind === 'workouts' ? (zh?'次':'workouts') : 'BMI'
  const days = Math.max(1, Math.round((Date.parse(achieved.date)-Date.parse(goal.started))/86400000)+1)
  return { title: options.values ? name : (zh?'我完成了自己的目标':'I reached my personal goal'),
    detail: options.values ? `${format(goal.start)} → ${format(achieved.value)} ${unit}` : (zh?'每一次坚持，都算数':'Every step counts'),
    elapsed: options.elapsed ? (zh?`坚持 ${days} 天`:`${days} ${days === 1 ? 'day' : 'days'} since setting this goal`) : '',
    source: options.values ? goal.kind === 'bmi' ? (zh?'根据记录体重和设定目标时的身高计算；BMI ≠ 体脂率':'Calculated from logged weight and goal-start height; BMI ≠ body fat') : achieved.source === 'device' ? (zh?'来源：设备读数（用户记录/导入）':'Source: device reading (entered/imported)') : (zh?'来源：用户记录':'Source: user logs') : '' }
}
