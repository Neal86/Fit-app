import { Capacitor } from '@capacitor/core'
import { localDate } from './dates'
import type { HealthDay } from '../types'

/** Apple Health (iOS) / Health Connect (Android) access. Web builds always report unavailable. */
async function plugin() {
  if (!Capacitor.isNativePlatform()) return undefined
  const { Health } = await import('@capgo/capacitor-health')
  return Health
}

export async function healthAvailable() {
  try { const h = await plugin(); return h ? (await h.isAvailable()).available : false } catch { return false }
}

export async function connectHealth() {
  const h = await plugin()
  if (!h) return false
  const status = await h.requestAuthorization({ read: ['weight', 'steps', 'sleep', 'restingHeartRate', 'heartRateVariability'] })
  return status.readAuthorized.length > 0 || status.readDenied.length < 2
}

export type HealthData = { weights: { date: string; weightKg: number }[]; steps: { date: string; steps: number }[]; daily: HealthDay[] }

export async function readHealth(days = 30): Promise<HealthData> {
  const h = await plugin()
  if (!h) return { weights: [], steps: [], daily: [] }
  const end = new Date()
  const start = new Date(end.getTime() - days * 86400000)
  const range = { startDate: start.toISOString(), endDate: end.toISOString() }
  const recent = { startDate: new Date(end.getTime() - Math.min(days, 21) * 86400000).toISOString(), endDate: end.toISOString() }
  const none = { samples: [] as Awaited<ReturnType<typeof h.readSamples>>['samples'] }
  const [weights, steps, sleep, rhr, hrv] = await Promise.all([
    h.readSamples({ dataType: 'weight', ...range, limit: 500 }).catch(() => none),
    h.queryAggregated({ dataType: 'steps', ...range, bucket: 'day', aggregation: 'sum' }).catch(() => ({ samples: [] })),
    h.readSamples({ dataType: 'sleep', ...recent, limit: 2000 }).catch(() => none),
    h.readSamples({ dataType: 'restingHeartRate', ...recent, limit: 200 }).catch(() => none),
    h.readSamples({ dataType: 'heartRateVariability', ...recent, limit: 1000 }).catch(() => none),
  ])
  // Keep the last weight reading of each day.
  const perDay = new Map<string, number>()
  for (const s of [...weights.samples].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    if (s.value >= 30 && s.value <= 300) perDay.set(localDate(new Date(s.startDate)), Math.round(s.value * 10) / 10)
  }
  return {
    weights: [...perDay].map(([date, weightKg]) => ({ date, weightKg })),
    steps: steps.samples.map((s) => ({ date: localDate(new Date(s.startDate)), steps: Math.round(s.value) })),
    daily: dailyRecovery(sleep.samples, rhr.samples, hrv.samples),
  }
}

type Sample = { startDate: string; endDate: string; value: number; sleepState?: string }

/** Sleep minutes per wake-up day (overlapping samples merged), plus daily resting HR and average HRV. */
export function dailyRecovery(sleep: Sample[], rhr: Sample[], hrv: Sample[]): HealthDay[] {
  const days = new Map<string, HealthDay>()
  const get = (date: string) => { const d = days.get(date) ?? { date }; days.set(date, d); return d }
  const asleep = sleep.filter((s) => !s.sleepState || !['inBed', 'awake'].includes(s.sleepState))
    .map((s) => ({ start: new Date(s.startDate).getTime(), end: new Date(s.endDate).getTime() }))
    .filter((s) => s.end > s.start).sort((a, b) => a.start - b.start)
  const merged: { start: number; end: number }[] = []
  for (const s of asleep) {
    const last = merged[merged.length - 1]
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end)
    else merged.push({ ...s })
  }
  const perDay = new Map<string, number>()
  for (const s of merged) { const d = localDate(new Date(s.end)); perDay.set(d, (perDay.get(d) ?? 0) + (s.end - s.start) / 60000) }
  for (const [d, min] of perDay) if (min >= 60 && min <= 16 * 60) get(d).sleepMin = Math.round(min)
  for (const s of rhr) if (s.value >= 30 && s.value <= 120) get(localDate(new Date(s.startDate))).restingHr = Math.round(s.value)
  const hrvDays = new Map<string, number[]>()
  for (const s of hrv) if (s.value > 5 && s.value < 300) { const d = localDate(new Date(s.startDate)); hrvDays.set(d, [...(hrvDays.get(d) ?? []), s.value]) }
  for (const [d, xs] of hrvDays) get(d).hrv = Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}
