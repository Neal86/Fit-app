import { Capacitor } from '@capacitor/core'
import { localDate } from './dates'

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
  const status = await h.requestAuthorization({ read: ['weight', 'steps'] })
  return status.readAuthorized.length > 0 || status.readDenied.length < 2
}

export type HealthData = { weights: { date: string; weightKg: number }[]; steps: { date: string; steps: number }[] }

export async function readHealth(days = 30): Promise<HealthData> {
  const h = await plugin()
  if (!h) return { weights: [], steps: [] }
  const end = new Date()
  const start = new Date(end.getTime() - days * 86400000)
  const range = { startDate: start.toISOString(), endDate: end.toISOString() }
  const [weights, steps] = await Promise.all([
    h.readSamples({ dataType: 'weight', ...range, limit: 500 }).catch(() => ({ samples: [] })),
    h.queryAggregated({ dataType: 'steps', ...range, bucket: 'day', aggregation: 'sum' }).catch(() => ({ samples: [] })),
  ])
  // Keep the last weight reading of each day.
  const perDay = new Map<string, number>()
  for (const s of [...weights.samples].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    if (s.value >= 30 && s.value <= 300) perDay.set(localDate(new Date(s.startDate)), Math.round(s.value * 10) / 10)
  }
  return {
    weights: [...perDay].map(([date, weightKg]) => ({ date, weightKg })),
    steps: steps.samples.map((s) => ({ date: localDate(new Date(s.startDate)), steps: Math.round(s.value) })),
  }
}
