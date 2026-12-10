import { shareText } from '../lib/share'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Award, Dumbbell, Flame, Repeat, Timer, TrendingDown, TrendingUp } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { estimate1RM, sessionVolume } from '../lib/training'
import { toDisplayWeight, wUnit } from '../lib/units'
import type { WorkoutLog } from '../types'

function bestByExercise(logs: WorkoutLog[]) {
  const best = new Map<string, number>()
  for (const l of logs) for (const s of l.sets ?? []) {
    if (!s.done || !s.weightKg || !s.reps) continue
    const e = estimate1RM(s.weightKg, s.reps)
    if (e > (best.get(s.exerciseId) ?? 0)) best.set(s.exerciseId, e)
  }
  return best
}

export default function WorkoutSummary() {
  const { logId } = useParams()
  const { state, notify } = useStore()
  const { t, tc, exName, lang } = useI18n()
  const unit = state.profile.unit
  const index = state.logs.findIndex((l) => l.id === logId)
  if (index < 0) return <Navigate to="/progress" replace />
  const log = state.logs[index]
  const earlier = state.logs.slice(index + 1) // logs are newest first
  const previous = earlier.find((l) => l.workoutId === log.workoutId)
  const volume = sessionVolume(log)
  const prevVolume = previous ? sessionVolume(previous) : 0
  const sets = log.sets?.length ?? 0
  const reps = (log.sets ?? []).reduce((s, x) => s + (x.reps ?? 0), 0)

  const before = bestByExercise(earlier)
  const now = bestByExercise([log])
  const names = new Map(state.workouts.flatMap((w) => w.exercises.map((e) => [e.id, exName(e.id, e.name)] as const)))
  const prs = [...now].filter(([id, e1]) => before.has(id) && e1 > before.get(id)! + 0.01).map(([id, e1]) => {
    const top = (log.sets ?? []).filter((s) => s.exerciseId === id && s.weightKg && s.reps).sort((a, b) => estimate1RM(b.weightKg!, b.reps!) - estimate1RM(a.weightKg!, a.reps!))[0]
    return { id, name: names.get(id) ?? id, e1, gain: e1 - before.get(id)!, top }
  })
  const delta = previous && prevVolume ? Math.round(((volume - prevVolume) / prevVolume) * 100) : undefined
  const vol = (kg: number) => `${Math.round(toDisplayWeight(kg, unit)).toLocaleString()} ${wUnit(unit)}`

  return (
    <section className="summary-page">
      <div className="summary-hero">
        <div className="summary-burst"><Award size={34} /></div>
        <span>{t('Workout complete')}</span>
        <h1>{tc(log.title)}</h1>
        <p>{prs.length ? t('{n} new personal records. Great session!', { n: prs.length }) : t('Another one done. Consistency is what moves the needle.')}</p>
      </div>
      <div className="summary-stats">
        <div><Timer /><strong>{log.duration}</strong><span>{t(log.duration === 1 ? 'minute' : 'minutes')}</span></div>
        <div><Repeat /><strong>{sets}</strong><span>{t('sets')}</span></div>
        <div><Dumbbell /><strong>{volume ? vol(volume) : reps}</strong><span>{volume ? t('volume') : t('reps')}</span></div>
        <div><Flame /><strong>{log.calories}</strong><span>kcal</span></div>
      </div>
      {delta !== undefined && (
        <p className={`summary-delta ${delta >= 0 ? 'up' : 'down'}`}>
          {delta >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
          {delta >= 0 ? t('{n}% more volume than last time ({prev}).', { n: delta, prev: vol(prevVolume) }) : t('{n}% less volume than last time ({prev}). Lighter days are fine.', { n: Math.abs(delta), prev: vol(prevVolume) })}
        </p>
      )}
      {prs.length > 0 && (
        <div className="panel">
          <h2 className="summary-title"><Award size={18} />{t('Personal records')}</h2>
          <ul className="pr-list">{prs.map((r) => (
            <li key={r.id}><strong>{r.name}</strong><span>{r.top ? `${toDisplayWeight(r.top.weightKg!, unit)} ${wUnit(unit)} × ${r.top.reps}` : ''}</span><em>+{toDisplayWeight(r.gain, unit).toFixed(1)} {wUnit(unit)} e1RM</em></li>
          ))}</ul>
        </div>
      )}
      <div className="summary-actions">
        <button className="secondary-button" onClick={() => { void shareText('OkiFit', lang === 'zh' ? `我完成了 ${log.duration} 分钟训练！一起坚持。` : `I completed a ${log.duration}-minute workout! Join me.`).then(result => { if (result === 'copied') notify(t('Copied')) }).catch(() => notify(t('Sharing is unavailable.'))) }}>{t('Share workout')}</button>
        <Link className="secondary-button" to="/community">{t('Achievements & friends')}</Link>
        <Link className="secondary-button" to="/progress">{t('See progress')}</Link>
        <Link className="primary-button" to="/">{t('Done')}</Link>
      </div>
    </section>
  )
}
