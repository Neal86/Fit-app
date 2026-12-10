// The "connected coach": training and nutrition informing each other, recovery, and proactive insights.
import type { AppState, Checkin, Profile, WorkoutLog } from '../types'
import type { Msg } from '../i18n'
import { addDays, daysBetween, localDate, parseLocal, startOfWeek } from './dates'
import { CALORIE_FLOOR, bmr, dailyTargets, dayTotals, type Targets } from './nutrition'
import { countLoggedDays, weeklyReport, weightTrend } from './progress'
import { WEEKDAYS, nextWorkout, sessionVolume } from './training'

const logDate = (l: WorkoutLog) => localDate(new Date(l.completedAt))
const hardSessions = (s: AppState) => s.workouts.filter((w) => (w.kind ?? 'strength') !== 'mobility')

/** A training day has a planned (non-mobility) session, or any logged workout. */
export function isTrainingDay(state: AppState, date: string) {
  if (state.logs.some((l) => logDate(l) === date)) return true
  const day = WEEKDAYS[parseLocal(date).getDay()]
  return hardSessions(state).some((w) => w.day === day)
}

export type DayTargets = Targets & { trainingDay: boolean; cycleKcal: number; base: number }

/**
 * Calorie cycling: a little more food (mostly carbs) on training days and a little less on
 * rest days, keeping the weekly total equal to the base target. Rest days never drop below
 * the safety floor.
 */
export function dayTargets(state: AppState, date: string, now = parseLocal(date)): DayTargets {
  const base = dailyTargets(state.profile, now)
  const training = isTrainingDay(state, date)
  const n = Math.min(6, new Set(hardSessions(state).map((w) => w.day)).size)
  const p = state.profile
  if (p.cycleCalories === false || n === 0) return { ...base, trainingDay: training, cycleKcal: 0, base: base.kcal }
  const floor = Math.max(CALORIE_FLOOR[p.sex], bmr(p, now))
  let bonus = Math.round((base.kcal * 0.08) / 10) * 10
  let restCut = Math.round((bonus * n) / (7 - n) / 10) * 10
  // Keep rest days above the floor: shrink the swing if needed.
  if (base.kcal - restCut < floor) {
    restCut = Math.max(0, Math.floor((base.kcal - floor) / 10) * 10)
    bonus = Math.round((restCut * (7 - n)) / n / 10) * 10
  }
  const delta = training ? bonus : -restCut
  if (!delta) return { ...base, trainingDay: training, cycleKcal: 0, base: base.kcal }
  return { ...base, kcal: base.kcal + delta, carbs: Math.max(0, base.carbs + Math.round(delta / 4)), trainingDay: training, cycleKcal: delta, base: base.kcal }
}

// ---------- recovery / readiness ----------

export type Readiness = { score: number; level: 'green' | 'yellow' | 'red'; reasons: Msg[]; checkin?: Checkin }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : undefined }

/** Average intake over the last few days that have food logged (ignores empty days). */
export function recentFueling(state: AppState, date: string, days = 3) {
  const logged: { kcal: number; protein: number }[] = []
  for (let i = 1; i <= 7 && logged.length < days; i++) {
    const t = dayTotals(state.foodLog, addDays(date, -i))
    if (t.kcal > 0) logged.push(t)
  }
  if (logged.length < 2) return undefined
  const base = dailyTargets(state.profile, parseLocal(date))
  const kcal = logged.reduce((s, x) => s + x.kcal, 0) / logged.length
  const protein = logged.reduce((s, x) => s + x.protein, 0) / logged.length
  return { kcalRatio: kcal / base.kcal, proteinRatio: protein / base.protein, kcal: Math.round(kcal), protein: Math.round(protein), target: base }
}

/** How ready the body is to train today, from the check-in, health data, food and recent load. */
export function readiness(state: AppState, date: string): Readiness | undefined {
  const reasons: Msg[] = []
  let score = 75
  let signals = 0
  const checkin = state.checkins.find((c) => c.date === date)
  if (checkin) {
    signals++
    const pts = { 1: -15, 2: 0, 3: 8 } as const
    score += pts[checkin.sleep] + pts[checkin.energy] + ({ 1: -15, 2: -5, 3: 5 } as const)[checkin.soreness]
    if (checkin.sleep === 1) reasons.push({ text: 'You slept poorly.' })
    if (checkin.energy === 1) reasons.push({ text: 'Energy is low today.' })
    if (checkin.soreness === 1) reasons.push({ text: "You're still very sore." })
  }
  const health = state.healthDaily ?? []
  const today = health.find((h) => h.date === date)
  if (today?.sleepMin && !checkin) {
    signals++
    const h = today.sleepMin / 60
    if (h < 6) { score -= 12; reasons.push({ text: 'Only {h} h of sleep last night.', params: { h: h.toFixed(1) } }) } else if (h >= 7.5) score += 5
  }
  const past = health.filter((h) => h.date < date && h.date >= addDays(date, -14))
  const hrvBase = median(past.map((h) => h.hrv).filter((v): v is number => !!v))
  if (today?.hrv && hrvBase && past.filter((h) => h.hrv).length >= 5) {
    signals++
    if (today.hrv < hrvBase * 0.85) { score -= 10; reasons.push({ text: 'Heart-rate variability is below your normal.' }) } else if (today.hrv > hrvBase * 1.05) score += 4
  }
  const rhrBase = median(past.map((h) => h.restingHr).filter((v): v is number => !!v))
  if (today?.restingHr && rhrBase && past.filter((h) => h.restingHr).length >= 5) {
    signals++
    if (today.restingHr > rhrBase + 5) { score -= 10; reasons.push({ text: 'Resting heart rate is higher than usual.' }) }
  }
  const fuel = recentFueling(state, date)
  if (fuel) {
    if (fuel.kcalRatio < 0.7) { score -= 10; reasons.push({ text: "You've eaten about {n}% of your calorie target lately.", params: { n: Math.round(fuel.kcalRatio * 100) } }) }
    if (fuel.proteinRatio < 0.7) { score -= 6; reasons.push({ text: 'Protein has been low ({g} g a day).', params: { g: fuel.protein } }) }
  }
  let streak = 0
  for (let i = 1; i <= 6; i++) { if (state.logs.some((l) => logDate(l) === addDays(date, -i))) streak++; else break }
  if (streak >= 3) { score -= 8; reasons.push({ text: 'You trained {n} days in a row.', params: { n: streak } }) }
  const lastHard = state.logs.find((l) => logDate(l) === addDays(date, -1))
  const rpes = (lastHard?.sets ?? []).map((s) => s.rpe).filter((r): r is number => !!r)
  if (rpes.length >= 3 && rpes.reduce((a, b) => a + b, 0) / rpes.length >= 9) { score -= 6; reasons.push({ text: "Yesterday's session was very hard." }) }

  if (!signals) return undefined
  score = Math.max(0, Math.min(100, Math.round(score)))
  return { score, level: score >= 70 ? 'green' : score >= 50 ? 'yellow' : 'red', reasons, checkin }
}

/** A lighter session: one set fewer on each exercise (min 2) and ~10% less load. */
export const lighten = (sets: number) => Math.min(sets, Math.max(2, sets - 1))
export const LIGHT_LOAD = 0.9

// ---------- proactive insights ----------

export type InsightAction =
  | { type: 'adjust'; kcal: number }
  | { type: 'log-food' }
  | { type: 'weigh' }
  | { type: 'review' }
  | { type: 'start'; workoutId: string }
  | { type: 'link'; to: string }

export type Insight = { id: string; tone: 'good' | 'info' | 'warn'; title: Msg; text: Msg; action?: InsightAction & { label: string }; pro?: boolean }

/** Exercises whose best set has not improved for three sessions in a row. */
export function stalledExercises(state: AppState) {
  const byEx = new Map<string, { date: string; best: number }[]>()
  for (const log of state.logs) {
    for (const s of log.sets ?? []) {
      if (!s.done || !s.weightKg || !s.reps) continue
      const e1rm = s.weightKg * (1 + s.reps / 30)
      const list = byEx.get(s.exerciseId) ?? []
      const same = list.find((x) => x.date === log.completedAt)
      if (same) same.best = Math.max(same.best, e1rm)
      else list.push({ date: log.completedAt, best: e1rm })
      byEx.set(s.exerciseId, list)
    }
  }
  const stalled: string[] = []
  for (const [id, list] of byEx) {
    // logs are newest first; need 4 sessions: the older best must not be beaten by the 3 newest.
    if (list.length < 4) continue
    const [a, b, c, d] = list
    if (Math.max(a.best, b.best, c.best) <= d.best * 1.005) stalled.push(id)
  }
  return stalled
}

export function exerciseNameOf(state: AppState, id: string) {
  for (const w of state.workouts) for (const e of w.exercises) if (e.id === id) return e.name
  return id
}

/**
 * Things the coach brings up without being asked, most important first.
 * Each id is scoped to a day or week so a dismissed card comes back only when it applies again.
 */
export function proactiveInsights(state: AppState, now = new Date()): Insight[] {
  const out: Insight[] = []
  const date = localDate(now)
  const week = localDate(startOfWeek(now))
  const p: Profile = state.profile
  const dismissed = new Set(state.preferences.dismissedInsights ?? [])
  const report = weeklyReport(state, now)

  // 1. Weekly review: Friday evening through Monday.
  const dow = now.getDay()
  const reviewWeek = dow === 1 ? localDate(startOfWeek(new Date(now.getTime() - 3 * 86400000))) : week
  if ((dow === 0 || dow === 1 || dow === 6 || (dow === 5 && now.getHours() >= 17)) && (state.logs.length || state.foodLog.length)) {
    out.push({ id: `review:${reviewWeek}`, tone: 'info', title: { text: 'Your weekly review is ready' }, text: { text: 'Training, food and weight in one place, with what to change next week.' }, action: { type: 'review', label: 'Open review' } })
  }

  // 2. Target adjustment from the real weight trend (plateau or too fast).
  if (report.adjustment) {
    const k = report.adjustment.kcal
    out.push({ id: `adjust:${week}:${k}`, tone: 'warn', title: k < 0 ? { text: 'Progress has stalled' } : { text: 'Time to eat a little more' }, text: report.adjustment.reason, action: { type: 'adjust', kcal: k, label: k > 0 ? 'Raise target by {n} kcal' : 'Lower target by {n} kcal' }, pro: true })
  }

  // 3. Logging lapsed after being consistent.
  const lastFood = state.foodLog.reduce((m, f) => (f.date > m ? f.date : m), '')
  if (lastFood && daysBetween(lastFood, date) >= 2 && countLoggedDays(state, 14, now) >= 4) {
    out.push({ id: `lapse:${date}`, tone: 'info', title: { text: 'Missing a few meals?' }, text: { text: 'Nothing logged for {n} days. Even a rough entry keeps your targets accurate.', params: { n: daysBetween(lastFood, date) } }, action: { type: 'log-food', label: 'Log a meal' } })
  }

  // 4. Training gap.
  const lastLog = state.logs[0] ? logDate(state.logs[0]) : undefined
  const next = nextWorkout(state.workouts, state.logs, now)
  if (lastLog && daysBetween(lastLog, date) >= 5 && p.weeklyTarget >= 2 && next) {
    out.push({ id: `gap:${date}`, tone: 'warn', title: { text: "It's been {n} days since your last workout", params: { n: daysBetween(lastLog, date) } }, text: { text: 'Restart with a short session today. 20 minutes still keeps your progress moving.' }, action: { type: 'start', workoutId: next.id, label: 'Start {title}' } })
  }

  // 5. Under-fuelled while training hard.
  const fuel = recentFueling(state, date)
  const trainedRecently = state.logs.filter((l) => daysBetween(logDate(l), date) <= 4).length
  if (fuel && trainedRecently >= 2 && (fuel.proteinRatio < 0.75 || fuel.kcalRatio < 0.7)) {
    out.push({ id: `fuel:${date}`, tone: 'warn', title: { text: 'Your training needs more fuel' }, text: fuel.proteinRatio < 0.75 ? { text: 'Protein is averaging {g} g against {target} g. Add a protein source to your next two meals so the work turns into muscle.', params: { g: fuel.protein, target: fuel.target.protein } } : { text: "You're eating about {n}% of your target on training days. Recovery and strength will suffer.", params: { n: Math.round(fuel.kcalRatio * 100) } } })
  }

  // 6. A lift has stalled.
  const stalled = stalledExercises(state)
  if (stalled.length) {
    out.push({ id: `stall:${week}:${stalled[0]}`, tone: 'info', title: { text: '{name} has stalled', params: { name: exerciseNameOf(state, stalled[0]) } }, text: { text: 'No progress in 3 sessions. Take 10% off for one week, then build back up. Check sleep and protein too.' } })
  }

  // 7. GLP-1: protein first and strength training to keep muscle.
  if (p.glp1) {
    const t = dayTotals(state.foodLog, addDays(date, -1))
    const base = dailyTargets(p, now)
    if (t.kcal > 0 && t.protein < base.protein * 0.8) {
      out.push({ id: `glp1:${date}`, tone: 'info', title: { text: 'Protein first today' }, text: { text: 'With a smaller appetite, start each meal with the protein. Yesterday was {g} g of {target} g.', params: { g: Math.round(t.protein), target: base.protein } } })
    }
    const strength = state.logs.filter((l) => daysBetween(logDate(l), date) <= 7).length
    if (strength < 2) out.push({ id: `glp1-train:${week}`, tone: 'info', title: { text: 'Keep the muscle you have' }, text: { text: 'Strength training 2–3 times a week helps make sure the weight you lose is mostly fat.' } })
  }

  // 8. No weigh-in for a while with a weight goal.
  const lastWeigh = state.weightHistory[state.weightHistory.length - 1]?.date
  if (p.targetWeightKg && (!lastWeigh || daysBetween(lastWeigh, date) >= 7)) {
    out.push({ id: `weigh:${week}`, tone: 'info', title: { text: 'Weigh-in time' }, text: { text: 'A weekly weigh-in keeps your trend and goal date accurate. Same time, same scale.' }, action: { type: 'weigh', label: 'Log weight' } })
  }

  return out.filter((i) => !dismissed.has(i.id))
}

// ---------- weekly review ----------

export type WeekReview = ReturnType<typeof weekReview>

/** Everything for the weekly review, for a week starting Monday `weekStart`. */
export function weekReview(state: AppState, weekStart: string) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const end = addDays(weekStart, 7)
  const prevStart = addDays(weekStart, -7)
  const inWeek = (l: WorkoutLog, from: string, to: string) => { const d = logDate(l); return d >= from && d < to }
  const logs = state.logs.filter((l) => inWeek(l, weekStart, end))
  const prevLogs = state.logs.filter((l) => inWeek(l, prevStart, weekStart))
  const volume = Math.round(logs.reduce((s, l) => s + sessionVolume(l), 0))
  const prevVolume = Math.round(prevLogs.reduce((s, l) => s + sessionVolume(l), 0))
  const daily = days.map((d) => {
    const t = dayTargets(state, d)
    const eaten = dayTotals(state.foodLog, d)
    return { date: d, target: t.kcal, proteinTarget: t.protein, trainingDay: t.trainingDay, eaten, trained: state.logs.some((l) => logDate(l) === d), logged: eaten.kcal > 0 }
  })
  const logged = daily.filter((d) => d.logged)
  const onTarget = logged.filter((d) => Math.abs(d.eaten.kcal - d.target) <= d.target * 0.1).length
  const proteinHit = logged.filter((d) => d.eaten.protein >= d.proteinTarget * 0.9).length
  const weights = state.weightHistory.filter((w) => w.date >= weekStart && w.date < end)
  const prevWeights = state.weightHistory.filter((w) => w.date >= prevStart && w.date < weekStart)
  const avg = (xs: { weightKg: number }[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x.weightKg, 0) / xs.length) * 10) / 10 : undefined)
  const weightAvg = avg(weights)
  const prevWeightAvg = avg(prevWeights)
  const trend = weightTrend(state.weightHistory, 21, addDays(end, -1))
  const report = weeklyReport(state, parseLocal(addDays(end, -1)))
  const prs = countPrs(state, weekStart, end)

  // What changes next week, and why.
  const next: Msg[] = []
  if (report.adjustment) next.push({ text: report.adjustment.kcal > 0 ? 'Raise daily calories by {n} kcal.' : 'Lower daily calories by {n} kcal.', params: { n: Math.abs(report.adjustment.kcal) } }, report.adjustment.reason)
  if (logs.length < state.profile.weeklyTarget) next.push({ text: 'Plan your {n} sessions now and put them in your calendar.', params: { n: state.profile.weeklyTarget } })
  if (logged.length && proteinHit < logged.length / 2) next.push({ text: 'Hit your protein target on at least 5 days: add a protein source to breakfast.' })
  if (stalledExercises(state).length) next.push({ text: 'Deload {name}: 10% lighter for one week.', params: { name: exerciseNameOf(state, stalledExercises(state)[0]) } })
  if (logged.length < 5) next.push({ text: 'Log food on at least 5 days so the coach can fine-tune your targets.' })
  if (!next.length) next.push({ text: 'Keep everything the same. It is working.' })

  return {
    weekStart, days: daily, sessions: logs.length, target: state.profile.weeklyTarget, minutes: logs.reduce((s, l) => s + l.duration, 0),
    volume, prevVolume, prs, daysLogged: logged.length, onTarget, proteinHit,
    avgKcal: logged.length ? Math.round(logged.reduce((s, d) => s + d.eaten.kcal, 0) / logged.length) : undefined,
    avgProtein: logged.length ? Math.round(logged.reduce((s, d) => s + d.eaten.protein, 0) / logged.length) : undefined,
    weightAvg, prevWeightAvg, trend, adjustment: report.adjustment, next,
    score: Math.round(Math.min(1, logs.length / Math.max(1, state.profile.weeklyTarget)) * 40 + (logged.length / 7) * 20 + (logged.length ? (onTarget / logged.length) * 20 + (proteinHit / logged.length) * 20 : 0)),
  }
}

function countPrs(state: AppState, from: string, to: string) {
  const best = new Map<string, number>()
  let count = 0
  for (const log of [...state.logs].reverse()) {
    const d = logDate(log)
    for (const s of log.sets ?? []) {
      if (!s.done || !s.weightKg || !s.reps) continue
      const e = s.weightKg * (1 + s.reps / 30)
      const prev = best.get(s.exerciseId)
      if (prev !== undefined && e > prev * 1.001 && d >= from && d < to) count++
      if (prev === undefined || e > prev) best.set(s.exerciseId, e)
    }
  }
  return count
}

/** Compact summary of the review for the AI coach to write about. */
export function reviewContext(r: WeekReview) {
  return {
    week: r.weekStart, sessions: `${r.sessions}/${r.target}`, minutes: r.minutes, volumeKg: r.volume, previousVolumeKg: r.prevVolume, personalRecords: r.prs,
    foodDaysLogged: r.daysLogged, caloriesOnTargetDays: r.onTarget, proteinTargetDays: r.proteinHit, avgKcal: r.avgKcal, avgProtein: r.avgProtein,
    weightAvgKg: r.weightAvg, previousWeightAvgKg: r.prevWeightAvg, trendKgPerWeek: r.trend?.kgPerWeek, score: r.score,
  }
}
