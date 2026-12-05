import type { AppState, WeightEntry } from '../types'
import type { Msg } from '../i18n'
import { addDays, daysBetween, localDate, startOfWeek, today } from './dates'
import { dailyTargets, dayTotals } from './nutrition'
import { sessionVolume } from './training'

/** Least-squares slope of weight over time, in kg per week. Needs ≥3 entries spanning ≥5 days. */
export function weightTrend(history: WeightEntry[], windowDays = 21, now = today()) {
  const from = addDays(now, -windowDays)
  const points = history.filter((h) => h.date >= from && h.date <= now)
  if (points.length < 3) return undefined
  const xs = points.map((p) => daysBetween(points[0].date, p.date))
  if (xs[xs.length - 1] < 5) return undefined
  const ys = points.map((p) => p.weightKg)
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0)
  const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  if (!den) return undefined
  const perDay = num / den
  return { kgPerWeek: Math.round(perDay * 7 * 100) / 100, current: Math.round((my + perDay * (xs[xs.length - 1] - mx)) * 10) / 10, points: points.length }
}

/** 7-day moving average for charting. */
export function movingAverage(history: WeightEntry[], days = 7) {
  return history.map((h) => {
    const from = addDays(h.date, -(days - 1))
    const win = history.filter((x) => x.date >= from && x.date <= h.date)
    return { date: h.date, weightKg: h.weightKg, avg: Math.round((win.reduce((s, x) => s + x.weightKg, 0) / win.length) * 10) / 10 }
  })
}

/** Weeks until the target weight at the current trend, if moving in the right direction. */
export function goalEta(current: number, target: number | undefined, kgPerWeek: number | undefined, now = new Date()) {
  if (!target || kgPerWeek === undefined) return undefined
  const delta = target - current
  if (Math.abs(delta) < 0.3) return { reached: true as const }
  if (!kgPerWeek || Math.sign(delta) !== Math.sign(kgPerWeek)) return { reached: false as const, onTrack: false as const }
  const weeks = delta / kgPerWeek
  const date = new Date(now.getTime() + weeks * 7 * 86400000)
  return { reached: false as const, onTrack: true as const, weeks: Math.round(weeks * 10) / 10, date: localDate(date) }
}

export type WeeklyReport = {
  weekStart: string
  sessions: number
  target: number
  minutes: number
  calories: number
  volumeKg: number
  daysLogged: number
  avgKcal?: number
  avgProtein?: number
  kcalTarget: number
  proteinTarget: number
  trend?: ReturnType<typeof weightTrend>
  eta?: ReturnType<typeof goalEta>
  insights: Msg[]
  adjustment?: { kcal: number; reason: Msg }
}

export function weeklyReport(state: AppState, now = new Date()): WeeklyReport {
  const start = startOfWeek(now)
  const weekStart = localDate(start)
  const logs = state.logs.filter((l) => new Date(l.completedAt) >= start)
  const targets = dailyTargets(state.profile, now)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).filter((d) => d <= localDate(now))
  const logged = days.map((d) => ({ d, t: dayTotals(state.foodLog, d) })).filter((x) => x.t.kcal > 0)
  const avgKcal = logged.length ? Math.round(logged.reduce((s, x) => s + x.t.kcal, 0) / logged.length) : undefined
  const avgProtein = logged.length ? Math.round(logged.reduce((s, x) => s + x.t.protein, 0) / logged.length) : undefined
  const trend = weightTrend(state.weightHistory, 21, localDate(now))
  const eta = goalEta(trend?.current ?? state.profile.weightKg, state.profile.targetWeightKg, trend?.kgPerWeek, now)
  const insights: Msg[] = []
  const p = state.profile

  const dayOfWeek = (now.getDay() + 6) % 7 + 1
  const expectedSoFar = Math.round((p.weeklyTarget * dayOfWeek) / 7)
  if (logs.length >= p.weeklyTarget) insights.push({ text: 'Weekly training goal reached: {done}/{target} sessions.', params: { done: logs.length, target: p.weeklyTarget } })
  else if (logs.length < expectedSoFar) insights.push({ text: expectedSoFar - logs.length > 1 ? "You're {n} sessions behind pace this week. A shorter session still counts." : "You're 1 session behind pace this week. A shorter session still counts.", params: { n: expectedSoFar - logs.length } })
  if (avgProtein !== undefined && avgProtein < targets.protein * 0.8) insights.push({ text: 'Protein is averaging {avg} g against a {target} g target. Add a protein source to two meals.', params: { avg: avgProtein, target: targets.protein } })
  if (avgKcal !== undefined && Math.abs(avgKcal - targets.kcal) > targets.kcal * 0.15) insights.push({ text: 'Calories are averaging {avg} vs a {target} kcal target.', params: { avg: avgKcal, target: targets.kcal } })
  if (logged.length && logged.length < Math.min(days.length, 4)) insights.push({ text: "Food logged on {n} of {days} days. More complete logs make the coach's advice more accurate.", params: { n: logged.length, days: days.length } })

  // Adaptive adjustment: only when intake is being tracked consistently and the trend is clear.
  let adjustment: WeeklyReport['adjustment']
  const consistent = state.foodLog.length > 0 && countLoggedDays(state, 14, now) >= 10
  if (trend && trend.points >= 5 && consistent) {
    const expected = targets.weeklyChangeKg
    const diff = trend.kgPerWeek - expected
    if (p.goal === 'Lose fat' && trend.kgPerWeek < -p.weightKg * 0.012) adjustment = { kcal: 150, reason: { text: "You're losing {rate} kg/week, faster than is easy to sustain. Eat a little more to protect muscle and energy.", params: { rate: Math.abs(trend.kgPerWeek) } } }
    else if (p.goal === 'Lose fat' && diff > 0.25 && !targets.floorApplied) adjustment = { kcal: -100, reason: { text: trend.kgPerWeek > 0 ? 'Weight is moving up ({rate} kg/week vs {planned} planned) despite consistent logging.' : 'Weight is moving down slowly ({rate} kg/week vs {planned} planned) despite consistent logging.', params: { rate: trend.kgPerWeek, planned: expected } } }
    else if (p.goal === 'Build muscle' && trend.kgPerWeek <= 0.05) adjustment = { kcal: 150, reason: { text: 'Weight is flat ({rate} kg/week). A small surplus supports muscle gain.', params: { rate: trend.kgPerWeek } } }
    else if (p.goal === 'Build muscle' && trend.kgPerWeek > p.weightKg * 0.0075) adjustment = { kcal: -100, reason: { text: 'Gaining {rate} kg/week is faster than needed for lean gain.', params: { rate: trend.kgPerWeek } } }
  }
  if (eta && 'onTrack' in eta && eta.onTrack === false && p.targetWeightKg) insights.push({ text: 'Your weight trend is not moving toward {target} kg yet.', params: { target: p.targetWeightKg } })
  if (!insights.length) insights.push({ text: 'Solid week so far. Keep logging so trends stay accurate.' })

  return {
    weekStart, sessions: logs.length, target: p.weeklyTarget,
    minutes: logs.reduce((s, l) => s + l.duration, 0), calories: logs.reduce((s, l) => s + l.calories, 0),
    volumeKg: Math.round(logs.reduce((s, l) => s + sessionVolume(l), 0)),
    daysLogged: logged.length, avgKcal, avgProtein, kcalTarget: targets.kcal, proteinTarget: targets.protein,
    trend, eta, insights, adjustment,
  }
}

export function countLoggedDays(state: AppState, days: number, now = new Date()) {
  const end = localDate(now)
  const from = addDays(end, -(days - 1))
  return new Set(state.foodLog.filter((f) => f.date >= from && f.date <= end).map((f) => f.date)).size
}

/** Sessions per week for the last `weeks` calendar weeks, oldest first. */
export function weeklySessions(state: AppState, weeks = 8, now = new Date()) {
  const thisWeek = startOfWeek(now)
  return Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisWeek)
    start.setDate(start.getDate() - (weeks - 1 - i) * 7)
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    const logs = state.logs.filter((l) => { const t = new Date(l.completedAt); return t >= start && t < end })
    return { weekStart: localDate(start), sessions: logs.length, volumeKg: Math.round(logs.reduce((s, l) => s + sessionVolume(l), 0)) }
  })
}

/** Consecutive days (ending today or yesterday) with a workout or any food logged. */
export function streak(state: AppState, now = new Date()) {
  const active = new Set<string>([...state.logs.map((l) => localDate(new Date(l.completedAt))), ...state.foodLog.map((f) => f.date)])
  let day = localDate(now)
  if (!active.has(day)) day = addDays(day, -1)
  let count = 0
  while (active.has(day)) { count++; day = addDays(day, -1) }
  return count
}

/** Compact, privacy-minimal summary sent to the AI coach. */
export function coachContext(state: AppState, now = new Date()) {
  const r = weeklyReport(state, now)
  const p = state.profile
  const t = dailyTargets(p, now)
  return {
    profile: { goal: p.goal, level: p.level, sex: p.sex, age: now.getFullYear() - p.birthYear, heightCm: p.heightCm, weightKg: p.weightKg, targetWeightKg: p.targetWeightKg, targetDate: p.targetDate, weeklyTarget: p.weeklyTarget, sessionMinutes: p.sessionMinutes, equipment: p.equipment, glp1: p.glp1 || undefined },
    targets: { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat },
    week: { sessions: r.sessions, target: r.target, minutes: r.minutes, volumeKg: r.volumeKg, daysFoodLogged: r.daysLogged, avgKcal: r.avgKcal, avgProtein: r.avgProtein },
    weightTrendKgPerWeek: r.trend?.kgPerWeek,
    plan: state.workouts.map((w) => ({ day: w.day, title: w.title, exercises: w.exercises.map((e) => `${e.name} ${e.sets}x${e.reps}`) })),
    recentSessions: state.logs.slice(0, 5).map((l) => ({ date: l.completedAt.slice(0, 10), title: l.title, minutes: l.duration, notes: l.notes?.slice(0, 120) })),
  }
}
