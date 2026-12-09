import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BatteryMedium, CalendarCheck, Dumbbell, Lightbulb, Lock, Moon, Sparkles, X, Zap } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { proactiveInsights, readiness, type Insight } from '../lib/coach'
import { today } from '../lib/dates'
import { track } from '../lib/telemetry'
import type { Checkin } from '../types'

/** Cards the coach brings up on its own, each with one action. */
export function InsightList({ limit = 3, onWeigh }: { limit?: number; onWeigh?: () => void }) {
  const { state, update, isPro, notify } = useStore()
  const { t, tm, tc } = useI18n()
  const navigate = useNavigate()
  const insights = useMemo(() => proactiveInsights(state), [state])

  const dismiss = (id: string) => update((s) => ({ ...s, preferences: { ...s.preferences, dismissedInsights: [...(s.preferences.dismissedInsights ?? []), id].slice(-60) } }))

  const act = (i: Insight) => {
    const a = i.action
    if (!a) return
    track('insight_action')
    if (a.type === 'adjust') {
      if (!isPro) { navigate('/pro'); return }
      update((s) => ({ ...s, profile: { ...s.profile, calorieAdjustment: s.profile.calorieAdjustment + a.kcal }, preferences: { ...s.preferences, dismissedInsights: [...(s.preferences.dismissedInsights ?? []), i.id].slice(-60) } }))
      notify(t(a.kcal > 0 ? 'Daily target raised by {n} kcal' : 'Daily target lowered by {n} kcal', { n: Math.abs(a.kcal) }))
    } else if (a.type === 'log-food') navigate('/nutrition', { state: { add: 'search' } })
    else if (a.type === 'weigh') { if (onWeigh) onWeigh(); else navigate('/progress') }
    else if (a.type === 'review') navigate('/review')
    else if (a.type === 'start') navigate(`/train/${a.workoutId}`)
    else if (a.type === 'link') navigate(a.to)
  }

  if (!insights.length) return null
  const label = (i: Insight) => {
    const a = i.action!
    if (a.type === 'adjust') return t(a.label, { n: Math.abs(a.kcal) })
    if (a.type === 'start') { const w = state.workouts.find((x) => x.id === a.workoutId); return t(a.label, { title: w ? tc(w.title) : '' }) }
    return t(a.label)
  }
  return (
    <ul className="insight-cards">
      {insights.slice(0, limit).map((i) => (
        <li key={i.id} className={`insight-card ${i.tone}`}>
          <span className="insight-icon">{i.tone === 'warn' ? <AlertTriangle size={17} /> : i.action?.type === 'review' ? <CalendarCheck size={17} /> : <Lightbulb size={17} />}</span>
          <div>
            <strong>{tm(i.title)}</strong>
            <small>{tm(i.text)}</small>
            {i.action && <button className={`secondary-button small${i.pro && !isPro ? ' locked' : ''}`} onClick={() => act(i)}>{i.pro && !isPro ? <Lock size={14} /> : i.action.type === 'adjust' ? <Zap size={14} /> : null}{i.pro && !isPro ? t('Unlock with Pro') : label(i)}</button>}
          </div>
          <button className="icon-button insight-close" aria-label={t('Dismiss')} onClick={() => dismiss(i.id)}><X size={15} /></button>
        </li>
      ))}
    </ul>
  )
}

const LEVELS: { key: keyof Pick<Checkin, 'sleep' | 'energy' | 'soreness'>; label: string; icon: typeof Moon; options: [string, string, string] }[] = [
  { key: 'sleep', label: 'Sleep', icon: Moon, options: ['Poor', 'OK', 'Great'] },
  { key: 'energy', label: 'Energy', icon: BatteryMedium, options: ['Low', 'OK', 'High'] },
  { key: 'soreness', label: 'Soreness', icon: Dumbbell, options: ['Very sore', 'A bit', 'Fresh'] },
]

/** Daily 3-tap check-in and the resulting readiness score. */
export function ReadinessCard({ compact }: { compact?: boolean }) {
  const { state, update } = useStore()
  const { t, tm } = useI18n()
  const date = today()
  const existing = state.checkins.find((c) => c.date === date)
  const r = readiness(state, date)
  // Compact card: keep the three questions open until all are answered, then collapse.
  const [answered, setAnswered] = useState<string[]>([])
  const answering = answered.length > 0 && answered.length < 3

  const set = (key: 'sleep' | 'energy' | 'soreness', value: 1 | 2 | 3) => {
    setAnswered((a) => (a.includes(key) ? a : [...a, key]))
    update((s) => {
      const cur = s.checkins.find((c) => c.date === date)
      const next: Checkin = cur ? { ...cur, [key]: value } : { id: uid(), date, sleep: 2, energy: 2, soreness: 2, [key]: value }
      return { ...s, checkins: [...s.checkins.filter((c) => c.date !== date), next].slice(-120) }
    })
    if (!existing) track('checkin')
  }

  const levelText = r ? (r.level === 'green' ? 'Ready to train' : r.level === 'yellow' ? 'Train, but leave 1–2 reps in reserve' : 'Go lighter today') : ''
  return (
    <div className={`panel readiness-card${r ? ` ${r.level}` : ''}`}>
      <div className="readiness-head">
        <div>
          <h2>{t('How do you feel today?')}</h2>
          <small>{r ? t(levelText) : t('Three taps. Your plan adjusts to how recovered you are.')}</small>
        </div>
        {r && <span className="readiness-score" aria-label={t('Readiness {n}/100', { n: r.score })}>{r.score}</span>}
      </div>
      {(!(compact && existing) || answering) && (
        <div className="checkin-rows">
          {LEVELS.map(({ key, label, icon: Icon, options }) => (
            <div key={key} className="checkin-row" role="radiogroup" aria-label={t(label)}>
              <span><Icon size={15} />{t(label)}</span>
              {options.map((o, i) => {
                const v = (i + 1) as 1 | 2 | 3
                return <button key={o} role="radio" aria-checked={existing?.[key] === v} className={existing?.[key] === v ? 'on' : ''} onClick={() => set(key, v)}>{t(o)}</button>
              })}
            </div>
          ))}
        </div>
      )}
      {r && r.reasons.length > 0 && <ul className="readiness-reasons">{r.reasons.slice(0, 3).map((m) => <li key={m.text}>{tm(m)}</li>)}</ul>}
      {compact && existing && !answering && <button className="link-button" onClick={() => { setAnswered([]); update((s) => ({ ...s, checkins: s.checkins.filter((c) => c.date !== date), deleted: [...s.deleted, existing.id] })) }}>{t('Redo check-in')}</button>}
    </div>
  )
}

/** "Training day +150 kcal" / "Rest day −90 kcal" chip. */
export function DayTypeChip({ trainingDay, cycleKcal }: { trainingDay: boolean; cycleKcal: number }) {
  const { t } = useI18n()
  if (!cycleKcal) return null
  return <span className={`day-chip ${trainingDay ? 'train' : 'rest'}`} title={t('Calories follow your training: more on training days, less on rest days, same weekly total.')}>{trainingDay ? <Dumbbell size={13} /> : <Sparkles size={13} />}{t(trainingDay ? 'Training day' : 'Rest day')} {cycleKcal > 0 ? '+' : '−'}{Math.abs(cycleKcal)} kcal</span>
}
