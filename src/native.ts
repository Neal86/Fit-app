import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { Network } from '@capacitor/network'
import { StatusBar, Style } from '@capacitor/status-bar'
import type { Workout } from './types'

export async function initializeNativePlatform() {
  if (!Capacitor.isNativePlatform()) return

  await StatusBar.setStyle({ style: Style.Light }).catch(() => undefined)
  if (Capacitor.getPlatform() === 'android') {
    await StatusBar.setBackgroundColor({ color: '#0f172a' }).catch(() => undefined)
  }

  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else App.minimizeApp()
  })

  Network.addListener('networkStatusChange', (status) => {
    window.dispatchEvent(new CustomEvent('fitflow:network', { detail: status }))
  })
}

export async function nativeSuccessFeedback() {
  if (!Capacitor.isNativePlatform()) return
  await Haptics.impact({ style: ImpactStyle.Medium }).catch(() => undefined)
}

export function isNativeApp() {
  return Capacitor.isNativePlatform()
}

const WEEKDAY_NUMBER: Record<string, number> = { Sunday: 1, Monday: 2, Tuesday: 3, Wednesday: 4, Thursday: 5, Friday: 6, Saturday: 7 }

/**
 * Schedule weekly local notifications on each planned training day.
 * Returns false when notifications are not permitted.
 */
export async function scheduleReminders(enabled: boolean, workouts: Workout[], time: string, lang: 'en' | 'zh' = 'en') {
  if (!Capacitor.isNativePlatform()) return false
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const pending = await LocalNotifications.getPending().catch(() => ({ notifications: [] }))
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) }).catch(() => undefined)
  if (!enabled) return true
  const perm = await LocalNotifications.requestPermissions().catch(() => ({ display: 'denied' as const }))
  if (perm.display !== 'granted') return false
  const [hour, minute] = time.split(':').map(Number)
  await LocalNotifications.schedule({
    notifications: workouts.map((w, i) => ({
      id: 1000 + i,
      title: lang === 'zh' ? `该练「${w.title}」了` : `Time for ${w.title}`,
      body: lang === 'zh' ? `${w.duration} 分钟 · ${w.exercises.length} 个动作，计划已准备好。` : `${w.duration} min · ${w.exercises.length} exercises. Your plan is ready.`,
      schedule: { on: { weekday: WEEKDAY_NUMBER[w.day] ?? 2, hour, minute }, allowWhileIdle: true },
    })).concat({
      // Sunday evening: the weekly review.
      id: 2000,
      title: lang === 'zh' ? '本周复盘已生成' : 'Your weekly review is ready',
      body: lang === 'zh' ? '训练、饮食和体重一页看完，还有下周该调整什么。' : 'Training, food and weight in one place, with what to change next week.',
      schedule: { on: { weekday: 1, hour: 19, minute: 0 }, allowWhileIdle: true },
    }),
  })
  return true
}
