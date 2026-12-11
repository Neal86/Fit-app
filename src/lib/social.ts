import type { WorkoutLog } from '../types'

export function achievements(logs: WorkoutLog[]) {
  const count = new Set(logs.filter(l => l.duration >= 1 && (l.completedExerciseIds?.length || l.sets?.some(s => s.done))).map(l => l.id)).size
  return [1, 5, 10, 25, 50, 100].map(goal => ({ goal, count: Math.min(count, goal), unlocked: count >= goal }))
}
export function captureReferral() {
  try {
    const params = new URL(location.href).searchParams
    const data = Object.fromEntries(['source','medium','campaign'].map(key => [key, params.get(`utm_${key}`) ?? '']).filter(([,value]) => /^[a-zA-Z0-9_.-]{1,80}$/.test(value)))
    if (Object.keys(data).length && !pendingCampaign()) localStorage.setItem('okifit-campaign',JSON.stringify({data,until:Date.now()+30*86400000}))
    const code = params.get('ref')
    if (code && /^[a-f0-9]{24}$/.test(code)) localStorage.setItem('okifit-referral', JSON.stringify({ code, until: Date.now()+30*86400000 }))
  } catch { /* unavailable storage */ }
}
export function pendingCampaign() {
  try { const v=JSON.parse(localStorage.getItem('okifit-campaign')||'null');return v?.until>Date.now()?v.data:undefined } catch { return undefined }
}
export function pendingReferral() {
  try { const value = JSON.parse(localStorage.getItem('okifit-referral') || 'null'); return value?.until > Date.now() ? value.code as string : undefined } catch { return undefined }
}
