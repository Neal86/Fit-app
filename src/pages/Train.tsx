import { confirmAiRequest } from '../lib/aiConsent'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, CheckCircle2, Dumbbell, Info, Moon, Pencil, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { ExerciseDetailSheet } from '../components/exercise/ExerciseDetailSheet'
import { ExerciseThumb } from '../components/exercise/ExerciseThumb'
import { AiQuota } from '../components/AiQuota'
import { isQuotaError } from '../lib/pro'
import { track } from '../lib/telemetry'
import { Empty, Modal, PageHeader, SectionTitle } from '../components/ui'
import { EXERCISES, WEEKDAYS, estimateCalories, generatePlan, sanitizePlan } from '../lib/training'
import { loadExerciseDb } from '../lib/exerciseDb'
import { muscleLabels, musclesFor } from '../lib/muscles'
import { addDays, localDate, parseLocal, startOfWeek, today } from '../lib/dates'
import { coachContext } from '../lib/progress'
import { api } from '../lib/api'
import { WeekStrip, type WeekDayInfo, type WeekDayStatus } from '../components/train/WeekStrip'
import { MuscleRecoveryMap } from '../components/train/MuscleRecoveryMap'
import { SessionCard } from '../components/train/SessionCard'
import { SwapExerciseDialog } from '../components/train/SwapExerciseDialog'
import type { Exercise, Workout } from '../types'
import '../dashboard-train.css'
import '../components/train/train-progress.css'

const statusLabel = (status: WeekDayStatus, t: (s: string) => string) =>
  status === 'done' ? t('Done') : status === 'planned' ? t('Planned') : t('Rest day')

export default function Train() {
  const { state, update, session, ai } = useStore()
  const { t, tc, exName, locale } = useI18n()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Workout>()
  const [swapping, setSwapping] = useState<{ workout: Workout; exercise: Exercise }>()
  const [aiOpen, setAiOpen] = useState(false)
  const [guide, setGuide] = useState<Exercise>()
  const p = state.profile
  const todayKey = today()
  const weekStart = localDate(startOfWeek(new Date()))
  const [selectedDate, setSelectedDate] = useState(todayKey)

  const days = useMemo<WeekDayInfo[]>(() => {
    const dayLocale = locale ?? 'en-US'
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i)
      const d = parseLocal(date)
      const weekday = WEEKDAYS[d.getDay()]
      const planned = state.workouts.some((w) => w.day === weekday)
      const done = state.logs.some((l) => localDate(new Date(l.completedAt)) === date)
      const status: WeekDayStatus = done ? 'done' : planned ? 'planned' : 'rest'
      return {
        date,
        weekday,
        weekdayLabel: d.toLocaleDateString(dayLocale, { weekday: 'short' }),
        dayNumber: d.getDate(),
        status,
        isToday: date === todayKey,
      }
    })
  }, [weekStart, locale, state.workouts, state.logs, todayKey])

  const selectedDay = days.find((d) => d.date === selectedDate) ?? days.find((d) => d.isToday) ?? days[0]
  const selectedPlanned = state.workouts.filter((w) => w.day === selectedDay.weekday)
  const selectedLogs = state.logs.filter((l) => localDate(new Date(l.completedAt)) === selectedDay.date)
  const nextPlanned = days.find((d) => d.status === 'planned' && d.date > selectedDay.date)
    ?? days.find((d) => d.status === 'planned')
  const selectedDayLabel = `${selectedDay.weekdayLabel} ${selectedDay.dayNumber}`
  const extraLogs = selectedLogs.filter((l) => !selectedPlanned.some((w) => w.id === l.workoutId))

  const sortedWorkouts = useMemo(() => {
    const order = (w: Workout) => (WEEKDAYS.indexOf(w.day) + 6) % 7
    return [...state.workouts].sort((a, b) => order(a) - order(b))
  }, [state.workouts])
  const trimmed = query.trim().toLowerCase()
  const filtered = trimmed
    ? sortedWorkouts.filter((w) => `${w.title} ${tc(w.title)} ${w.day} ${t(w.day)} ${w.exercises.map((e) => `${e.name} ${exName(e.id, e.name)}`).join(' ')}`.toLowerCase().includes(trimmed))
    : sortedWorkouts

  const regenerate = () => {
    if (state.workouts.length && !confirm(t('Replace your current plan with a new one based on your profile? Your workout history is kept.'))) return
    update((s) => ({ ...s, workouts: generatePlan(s.profile), planSource: 'generated' }), t('New plan generated'))
    track('plan_regenerated')
  }

  const applySwap = (replacement: Exercise) => {
    if (!swapping) return
    const { workout, exercise } = swapping
    update((s) => ({
      ...s,
      workouts: s.workouts.map((w) => (w.id === workout.id
        ? { ...w, exercises: w.exercises.map((ex) => (ex.id === exercise.id ? replacement : ex)) }
        : w)),
    }), t('Exercise swapped'))
    setSwapping(undefined)
  }

  return (
    <section className="train-page dt-page">
      <PageHeader
        eyebrow={t('Training plan')}
        title={t('Your week')}
        subtitle={[t('{n} sessions', { n: p.weeklyTarget }), t(p.goal), t(p.equipment === 'gym' ? 'Full gym' : p.equipment === 'dumbbells' ? 'Dumbbells' : 'No equipment'), state.planSource === 'ai' ? t('built by AI coach') : ''].filter(Boolean).join(' · ')}
        action={<div className="header-actions">
          <button className="secondary-button" onClick={regenerate}><RefreshCw size={17} />{t('Regenerate')}</button>
          <button className="primary-button" onClick={() => setAiOpen(true)}><Sparkles size={17} />{t('AI plan')}</button>
        </div>}
      />
      <div className="toolbar dt-toolbar">
        <input aria-label={t('Search workouts')} placeholder={t('Search workouts or exercises…')} value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && <button type="button" className="secondary-button small" onClick={() => setQuery('')}>{t('Clear')}</button>}
        <span>{t('{n} sessions', { n: filtered.length })}</span>
      </div>

      <div className="dt-train-grid">
        <div className="dt-train-main">
          {trimmed ? (
        filtered.length ? (
          <div className="cards-grid dt-cards-grid">
            {filtered.map((w) => (
              <div key={w.id} className="workout-card">
                <Link to={`/train/${w.id}`} className="card-link" aria-label={t('Open {title}', { title: tc(w.title) })} />
                <div className="card-top"><div className="card-icon"><Dumbbell /></div><span className="difficulty">{t(w.kind === 'conditioning' ? 'Conditioning' : w.kind === 'mobility' ? 'Recovery' : w.difficulty)}</span></div>
                <span>{t(w.day)}</span>
                <h3>{tc(w.title)}</h3>
                <p>{tc(w.description)}</p>
                <ul className="exercise-preview">{w.exercises.slice(0, 4).map((e) => {
                  const names = musclesFor(e.id).map((m) => muscleLabels[m][locale === 'zh-CN' ? 1 : 0])
                  return (
                    <li key={e.id} className="ev-plan-row">
                      <ExerciseThumb id={e.id} name={exName(e.id, e.name)} size="sm" />
                      <div className="ev-plan-info">
                        <button type="button" className="ex-link" onClick={() => setGuide(e)}>{exName(e.id, e.name)}<Info size={13} aria-hidden="true" /></button>
                        <div className="ev-plan-meta">
                          <small>{e.sets}×{tc(e.reps)}</small>
                          {names.length > 0 && (
                            <span className="ev-muscle-chips">
                              {names.slice(0, 2).map((muscle) => <span key={muscle} className="ev-muscle-chip">{muscle}</span>)}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}{w.exercises.length > 4 && <li className="muted">{t('+{n} more', { n: w.exercises.length - 4 })}</li>}</ul>
                <div className="card-meta"><span>{t('{n} min', { n: w.duration })} · ~{estimateCalories(w.kind ?? 'strength', w.duration, p.weightKg)} kcal</span><button className="icon-button" aria-label={t('Edit {title}', { title: tc(w.title) })} onClick={() => setEditing(structuredClone(w))}><Pencil /></button></div>
              </div>
            ))}
          </div>
        ) : <Empty title={t('No workouts found')} text={t('Try a different search or regenerate your plan.')} />
      ) : !state.workouts.length ? (
        <div className="panel dt-empty-card">
          <span className="dt-empty-icon"><Dumbbell size={22} /></span>
          <h2>{t('No plan yet')}</h2>
          <p>{t('No workouts in your week yet. Generate a starter plan or ask the AI coach.')}</p>
          <button className="primary-button dt-start-button" onClick={regenerate}><Sparkles size={17} />{t('Generate starter plan')}</button>
        </div>
      ) : (
        <section className="panel dt-day-panel" aria-labelledby="dt-day-title">
          <div className="dt-day-head">
            <div>
              {selectedDay.isToday && <span className="dt-eyebrow">{t('Today')}</span>}
              <h2 id="dt-day-title">{selectedDayLabel}</h2>
            </div>
            <span className={`dt-day-status is-${selectedDay.status}`}>
              {selectedDay.status === 'done' && <CheckCircle2 size={15} aria-hidden="true" />}
              {statusLabel(selectedDay.status, t)}
            </span>
          </div>
          {selectedPlanned.length === 0 && extraLogs.length === 0 && (
            <div className="dt-rest-state">
              <span className="dt-rest-icon" aria-hidden="true"><Moon size={22} /></span>
              <h3>{t('Rest day')}</h3>
              <p>{t('Recovery is part of the plan. Your next session is ready when you are.')}</p>
              {nextPlanned && (
                <button type="button" className="secondary-button" onClick={() => setSelectedDate(nextPlanned.date)}>
                  {t('Go to {day}', { day: `${nextPlanned.weekdayLabel} ${nextPlanned.dayNumber}` })}
                </button>
              )}
            </div>
          )}
          {selectedPlanned.map((w) => (
            <SessionCard
              key={w.id}
              workout={w}
              log={selectedLogs.find((l) => l.workoutId === w.id)}
              onEdit={(x) => setEditing(structuredClone(x))}
              onSwap={(workout, exercise) => setSwapping({ workout, exercise })}
              onGuide={setGuide}
            />
          ))}
          {extraLogs.map((l) => (
            <article key={l.id} className="dt-session-card is-done">
              <div className="dt-session-head">
                <span className="dt-session-icon" aria-hidden="true"><CheckCircle2 size={20} /></span>
                <div className="dt-session-title">
                  <span className="dt-pill">{t('Completed')}</span>
                  <h3>{tc(l.title)}</h3>
                </div>
              </div>
              <div className="dt-session-cta">
                <Link className="secondary-button dt-start-button" to={`/summary/${l.id}`}>{t('View summary')}</Link>
              </div>
            </article>
          ))}
        </section>
      )}
          {!trimmed && <WeekStrip days={days} selected={selectedDay.date} onSelect={setSelectedDate} />}
        </div>
        <aside className="dt-train-side">
          <MuscleRecoveryMap logs={state.logs} />
        </aside>
      </div>

      {editing && <EditWorkout workout={editing} onClose={() => setEditing(undefined)} onSave={(w) => { update((s) => ({ ...s, workouts: s.workouts.map((x) => (x.id === w.id ? w : x)) }), t('Workout updated')); setEditing(undefined) }} onDelete={() => { if (state.workouts.length <= 1) return; update((s) => ({ ...s, workouts: s.workouts.filter((x) => x.id !== editing.id) }), t('Workout removed')); setEditing(undefined) }} />}
      {swapping && <SwapExerciseDialog workout={swapping.workout} exercise={swapping.exercise} onClose={() => setSwapping(undefined)} onApply={applySwap} />}
      {aiOpen && <AiPlanDialog signedIn={!!session} enabled={ai.enabled} onClose={() => setAiOpen(false)} onApply={(workouts) => { update((s) => ({ ...s, workouts, planSource: 'ai' }), t('AI plan applied')); setAiOpen(false) }} context={() => coachContext(state)} token={session?.token} weightKg={p.weightKg} level={p.level} />}
      {guide && <ExerciseDetailSheet exercise={guide} onClose={() => setGuide(undefined)} />}
    </section>
  )
}

function EditWorkout({ workout, onClose, onSave, onDelete }: { workout: Workout; onClose: () => void; onSave: (w: Workout) => void; onDelete: () => void }) {
  const { t, tc, exName } = useI18n()
  const [w, setW] = useState(workout)
  const [adding, setAdding] = useState('')
  const setEx = (i: number, patch: Partial<Exercise>) => setW({ ...w, exercises: w.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) })
  const add = () => {
    const lib = EXERCISES.find((e) => e.id === adding)
    if (!lib || w.exercises.some((e) => e.id === lib.id)) return
    setW({ ...w, exercises: [...w.exercises, { id: lib.id, name: lib.name, sets: 3, reps: '8–12', restSeconds: 75, category: lib.category, weighted: lib.weighted, notes: lib.notes }] })
    setAdding('')
  }
  return (
    <Modal title={t('Edit workout')} onClose={onClose} wide>
      <div className="form">
        <label>{t('Name')}<input value={tc(w.title)} maxLength={50} onChange={(e) => setW({ ...w, title: e.target.value })} /></label>
        <label>{t('Day')}<select value={w.day} onChange={(e) => setW({ ...w, day: e.target.value })}>{WEEKDAYS.map((d) => <option key={d} value={d}>{t(d)}</option>)}</select></label>
      </div>
      <div className="edit-list">
        {w.exercises.map((e, i) => (
          <div key={e.id} className="edit-row">
            <strong>{exName(e.id, e.name)}</strong>
            <label>{t('Sets')}<input type="number" min={1} max={10} value={e.sets} onChange={(ev) => setEx(i, { sets: Math.max(1, Math.min(10, Number(ev.target.value))) })} /></label>
            <label>{t('Reps')}<input value={e.reps} maxLength={20} onChange={(ev) => setEx(i, { reps: ev.target.value })} /></label>
            <label>{t('Rest (s)')}<input type="number" min={0} max={300} step={15} value={e.restSeconds} onChange={(ev) => setEx(i, { restSeconds: Number(ev.target.value) })} /></label>
            <button className="icon-button danger" aria-label={t('Remove {name}', { name: exName(e.id, e.name) })} onClick={() => setW({ ...w, exercises: w.exercises.filter((_, j) => j !== i) })}><Trash2 /></button>
          </div>
        ))}
      </div>
      <div className="add-row">
        <select aria-label={t('Add an exercise…')} value={adding} onChange={(e) => setAdding(e.target.value)}>
          <option value="">{t('Add an exercise…')}</option>
          {EXERCISES.filter((e) => !w.exercises.some((x) => x.id === e.id)).map((e) => <option key={e.id} value={e.id}>{exName(e.id, e.name)} — {tc(e.category)}</option>)}
        </select>
        <button className="secondary-button" onClick={add} disabled={!adding}><Plus size={16} />{t('Add')}</button>
      </div>
      <div className="modal-actions">
        <button className="secondary-button danger" onClick={() => { if (confirm(t('Remove this workout from your plan?'))) onDelete() }}><Trash2 size={16} />{t('Remove workout')}</button>
        <button className="primary-button" disabled={!w.exercises.length || !w.title.trim()} onClick={() => onSave(w)}>{t('Save')}</button>
      </div>
    </Modal>
  )
}

function AiPlanDialog({ signedIn, enabled, onClose, onApply, context, token, weightKg, level }: { signedIn: boolean; enabled: boolean; onClose: () => void; onApply: (w: Workout[]) => void; context: () => unknown; token?: string; weightKg: number; level: Workout['difficulty'] }) {
  const { t, tc, exName, lang } = useI18n()
  const { showUpgrade, refreshAccount } = useStore()
  const [request, setRequest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ workouts: Workout[]; summary?: string }>()

  const run = async () => {
    if (!token) return
    if (!confirmAiRequest(lang, 'plan')) return
    setBusy(true); setError(''); setResult(undefined)
    try {
      const res = await api.aiPlan(token, context(), request.trim(), lang)
      // Match AI exercise names against the 800+ exercise library too; a failed load just keeps plain names.
      await loadExerciseDb().catch(() => undefined)
      const workouts = sanitizePlan(res.workouts, { weightKg, level })
      if (!workouts) throw new Error(t('The AI returned a plan we could not use. Try again or rephrase.'))
      setResult({ workouts, summary: res.summary })
    } catch (err) { if (isQuotaError(err)) showUpgrade(t((err as Error).message)); else setError(t((err as Error).message)) } finally { setBusy(false); void refreshAccount() }
  }

  return (
    <Modal title={t('AI training plan')} onClose={onClose} wide>
      {!signedIn ? <p className="form-note"><Link to="/profile" onClick={onClose}>{t('Sign in from Profile to use the AI coach.')}</Link></p>
        : !enabled ? <p className="form-note">{t('The AI coach is not configured on this server yet.')}</p>
          : <>
            <p className="muted">{t('The coach uses your profile, goal, equipment and recent sessions. Add anything else it should know.')}</p>
            <AiQuota />
            <textarea className="ai-input" rows={3} maxLength={600} placeholder={t("e.g. Sore left knee, avoid deep squats. I'd like a short Saturday cardio session.")} value={request} onChange={(e) => setRequest(e.target.value)} />
            {error && <p className="form-note warn" role="alert">{error}</p>}
            <div className="modal-actions"><button className="primary-button" onClick={run} disabled={busy}>{busy ? <><RefreshCw className="spin" size={16} />{t('Building…')}</> : <><Bot size={16} />{t('Build my plan')}</>}</button></div>
            {result && <div className="ai-result">
              {result.summary && <p>{result.summary}</p>}
              <SectionTitle title={t('Proposed week')} subtitle={t('{n} sessions', { n: result.workouts.length })} />
              {result.workouts.map((w) => <div key={w.id} className="ai-workout"><strong>{t(w.day)} — {tc(w.title)}</strong><small>{w.exercises.map((e) => `${exName(e.id, e.name)} ${e.sets}×${tc(e.reps)}`).join(' · ')}</small></div>)}
              <p className="form-note">{t('If you have pain or an injury, get it checked by a professional. The AI can make mistakes.')}</p>
              <div className="modal-actions"><button className="secondary-button" onClick={() => setResult(undefined)}>{t('Discard')}</button><button className="primary-button" onClick={() => onApply(result.workouts)}>{t('Use this plan')}</button></div>
            </div>}
          </>}
    </Modal>
  )
}
