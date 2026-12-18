import { isNativeApp } from '../native'
import { useEffect, useRef } from 'react'
import { useStore, uid } from '../storeContext'
import { connectHealth, readHealth } from './health'

/** Import weight and steps from the health app on launch and when the app returns to the foreground. */
export function useHealthSync() {
  const { state, update, session } = useStore()
  const enabled = state.preferences.healthSync
  const running = useRef(false)

  useEffect(() => {
    if (!enabled || !isNativeApp()) return
    let active = true
    const run = async () => {
      if (running.current) return
      running.current = true
      try {
        // v4.3 also reads sleep and heart data: ask once for the new permissions.
        if (localStorage.getItem('fitflow-health-scope') !== '2') { await connectHealth().catch(() => false); localStorage.setItem('fitflow-health-scope', '2') }
        const data = await readHealth(30)
        if (!active) return
        if (!data.weights.length && !data.steps.length && !data.daily.length) return
        update((s) => {
          const manual = new Set(s.weightHistory.filter((w) => w.source !== 'health').map((w) => w.date))
          const existing = new Map(s.weightHistory.filter((w) => w.source === 'health').map((w) => [w.date, w]))
          let changed = false
          const imported = data.weights.filter((w) => !manual.has(w.date)).map((w) => {
            const prev = existing.get(w.date)
            if (prev && prev.weightKg === w.weightKg) return prev
            changed = true
            return { id: prev?.id ?? uid(), date: w.date, weightKg: w.weightKg, source: 'health' as const }
          })
          const kept = s.weightHistory.filter((w) => w.source !== 'health' || !data.weights.some((d) => d.date === w.date))
          const weightHistory = changed ? [...kept, ...imported].sort((a, b) => a.date.localeCompare(b.date)) : s.weightHistory
          const latest = weightHistory[weightHistory.length - 1]
          return {
            ...s,
            weightHistory,
            profile: changed && latest ? { ...s.profile, weightKg: latest.weightKg } : s.profile,
            healthSteps: data.steps,
            healthDaily: data.daily,
          }
        })
      } catch { /* permission revoked or unavailable */ } finally { running.current = false }
    }
    void run()
    const onVisible = () => { if (document.visibilityState === 'visible') void run() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { active = false; document.removeEventListener('visibilitychange', onVisible) }
  }, [enabled, update, session?.email])
}
