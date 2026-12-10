import type { WorkoutLog } from '../types'

export function achievements(logs: WorkoutLog[]) {
  const count = new Set(logs.filter(l => l.duration >= 1 && (l.completedExerciseIds?.length || l.sets?.some(s => s.done))).map(l => l.id)).size
  return [1, 5, 10, 25, 50, 100].map(goal => ({ goal, count: Math.min(count, goal), unlocked: count >= goal }))
}
export function captureReferral() {
  try {
    const code = new URL(location.href).searchParams.get('ref')
    if (code && /^[a-f0-9]{24}$/.test(code)) localStorage.setItem('okifit-referral', JSON.stringify({ code, until: Date.now()+30*86400000 }))
  } catch { /* unavailable storage */ }
}
export function pendingReferral() {
  try { const value = JSON.parse(localStorage.getItem('okifit-referral') || 'null'); return value?.until > Date.now() ? value.code as string : undefined } catch { return undefined }
}
