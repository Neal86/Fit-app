import { API_BASE } from './api'

/**
 * Anonymous product counters and crash reports. No personal data: event names only,
 * and error reports without query strings or app state.
 */
export type EventName = 'goal_card_shared' | 'goal_card_downloaded' | 'paywall_view' | 'app_open' | 'onboarding_complete' | 'workout_complete' | 'food_logged' | 'weight_logged' | 'plan_regenerated' | 'health_connected' | 'lang_zh' | 'lang_en' | 'review_open' | 'insight_action' | 'checkin' | 'light_session' | 'meal_saved' | 'voice_used' | 'csv_export'

export const VERSION = '4.6.0'
let queue: EventName[] = []
let timer: number | undefined
let started = false
const reported = new Set<string>()

function send(body: unknown) {
  const url = `${API_BASE}/api/telemetry`
  const payload = JSON.stringify(body)
  try {
    if (!API_BASE && navigator.sendBeacon) { navigator.sendBeacon(url, new Blob([payload], { type: 'application/json' })); return }
    void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => undefined)
  } catch { /* never let telemetry break the app */ }
}

function flush() {
  window.clearTimeout(timer)
  timer = undefined
  if (!queue.length) return
  send({ events: queue })
  queue = []
}

export function track(name: EventName) {
  queue.push(name)
  if (queue.length >= 20) flush()
  else if (!timer) timer = window.setTimeout(flush, 15000)
}

export function reportError(error: unknown, context?: string) {
  const err = error instanceof Error ? error : new Error(String(error))
  const signature = `${err.message}|${(err.stack ?? '').split('\n')[1] ?? ''}`
  if (reported.has(signature) || reported.size > 20) return
  reported.add(signature)
  send({ error: { message: `${context ? `[${context}] ` : ''}${err.message}`.slice(0, 500), stack: err.stack?.slice(0, 4000), url: location.origin + location.pathname, version: VERSION } })
}

export function initTelemetry() {
  if (started || import.meta.env.MODE === 'test') return
  started = true
  window.addEventListener('error', (e) => reportError(e.error ?? e.message, 'window'))
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
}
