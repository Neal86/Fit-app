import { speakCue,stopCue,voiceAvailable } from '../lib/voice'
import { adaptWorkout } from '../lib/daily'
import { useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, CheckCircle2, Feather, Flame, Info, Pause, Play, Plus, Timer, TrendingUp, X } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { ExerciseDetailSheet } from '../components/exercise/ExerciseDetailSheet'
import { ExerciseDemo } from '../components/exercise/ExerciseDemo'
import { ExerciseThumb } from '../components/exercise/ExerciseThumb'
import { exerciseVisual } from '../components/exercise/exerciseVisual'
import { track } from '../lib/telemetry'
import { PageHeader } from '../components/ui'
import { estimateCalories, overloadSuggestion, parseRepRange } from '../lib/training'
import { formatTime, today } from '../lib/dates'
import { LIGHT_LOAD, lighten, readiness } from '../lib/coach'
import { fmtWeight, fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'
import { nativeSuccessFeedback } from '../native'
import { shouldWriteWorkouts, writeWorkoutToHealth } from '../lib/healthWrite'
import type { ActiveSession, Exercise, SetEntry } from '../types'

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
    osc.onended = () => void ctx.close()
  } catch { /* audio unavailable */ }
}

function elapsedSeconds(s: ActiveSession, now = Date.now()) {
  const pausedNow = s.pausedAt ? now - s.pausedAt : 0
  return Math.max(0, Math.floor((now - s.startedAt - s.pausedMs - pausedNow) / 1000))
}

/** Round a load to the nearest 2.5 kg plate step. */
const plate = (kg: number) => Math.round(kg / 2.5) * 2.5

function initialSets(exercises: Exercise[], suggestions: Map<string, ReturnType<typeof overloadSuggestion>>, light = false): SetEntry[] {
  return exercises.flatMap((e) => {
    const sug = suggestions.get(e.id)
    const range = parseRepRange(e.reps)
    const count = light ? lighten(e.sets) : e.sets
    return Array.from({ length: count }, (_, i) => {
      const w = e.weighted ? sug?.weightKg ?? sug?.last?.[i]?.weightKg : undefined
      return {
        exerciseId: e.id,
        setIndex: i,
        weightKg: w !== undefined && light ? plate(w * LIGHT_LOAD) : w,
        reps: light ? range?.min ?? sug?.reps : sug?.reps ?? range?.max,
        done: false,
      }
    })
  })
}

export default function WorkoutSession() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, update } = useStore()
  const { t, tm, tc, exName, lang } = useI18n()
  const zh=lang==='zh'
  const [focusMode,setFocusMode]=useState(false)
  const [voice,setVoice]=useState(false)
  const [voiceError,setVoiceError]=useState('')
  const speak=(text:string)=>{if(voice)void speakCue(text,zh?'zh-CN':'en-US').catch(()=>setVoiceError(zh?'语音不可用，请检查系统语音。':'Voice unavailable. Check system speech settings.'))}
  useEffect(()=>()=>stopCue(),[])
  const [guide, setGuide] = useState<Exercise>()
  const [params] = useSearchParams()
  const original = state.workouts.find((w) => w.id === id)
  const selectedEquipment = params.get('equipment')
  const workout = useMemo(() => {
    const snapshot = state.activeSession?.workoutId === id ? state.activeSession?.workoutSnapshot : undefined
    if (snapshot) return snapshot
    if (!original || !params.has('minutes')) return original
    const equipment = selectedEquipment === 'gym' || selectedEquipment === 'dumbbells' || selectedEquipment === 'bodyweight' ? selectedEquipment : state.profile.equipment
    return adaptWorkout(original, state.profile, Number(params.get('minutes')), equipment)
  }, [id, original, params, selectedEquipment, state.activeSession, state.profile])
  const [now, setNow] = useState(Date.now())
  const session = state.activeSession?.workoutId === id ? state.activeSession : undefined
  const other = state.activeSession && state.activeSession.workoutId !== id ? state.workouts.find((w) => w.id === state.activeSession?.workoutId) : undefined
  const unit = state.profile.unit

  const suggestions = useMemo(() => new Map((workout?.exercises ?? []).map((e) => [e.id, overloadSuggestion(e, state.logs)])), [workout, state.logs])

  useEffect(() => {
    if (!session) return
    const t = window.setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [session])

  // Rest timer end: haptic + beep once.
  const restLeft = session?.restEndsAt ? Math.max(0, Math.round((session.restEndsAt - Math.max(now, Date.now())) / 1000)) : 0
  useEffect(() => {
    if (session?.restEndsAt && restLeft <= 0) {
      void nativeSuccessFeedback()
      if (state.preferences.soundEnabled) beep()
      if (voice) void speakCue(zh?'休息结束。':'Rest complete.',zh?'zh-CN':'en-US').catch(()=>setVoiceError(zh?'语音不可用':'Voice unavailable'))
      update((s) => (s.activeSession ? { ...s, activeSession: { ...s.activeSession, restEndsAt: undefined } } : s))
    }
  }, [restLeft, session?.restEndsAt, state.preferences.soundEnabled, update, voice, zh])

  if (!workout) return <Navigate to="/train" replace />

  const setSession = (fn: (s: ActiveSession) => ActiveSession) => update((s) => (s.activeSession ? { ...s, activeSession: fn(s.activeSession) } : s))

  const start = (light = false) => {
    if (other && !confirm(t('Discard the unfinished "{title}" session and start this one?', { title: tc(other.title) }))) return
    update((s) => ({ ...s, activeSession: { workoutSnapshot: workout, workoutId: workout.id, startedAt: Date.now(), pausedMs: 0, sets: initialSets(workout.exercises, suggestions, light), notes: '', light: light || undefined } }))
    if (light) track('light_session')
  }

  const togglePause = () => setSession((s) => (s.pausedAt ? { ...s, pausedMs: s.pausedMs + (Date.now() - s.pausedAt), pausedAt: undefined } : { ...s, pausedAt: Date.now() }))

  const editSet = (exerciseId: string, setIndex: number, patch: Partial<SetEntry>) =>
    setSession((s) => ({ ...s, sets: s.sets.map((x) => (x.exerciseId === exerciseId && x.setIndex === setIndex ? { ...x, ...patch } : x)) }))

  const toggleSet = (ex: Exercise, set: SetEntry) => {
    const done = !set.done
    setSession((s) => ({
      ...s,
      sets: s.sets.map((x) => (x.exerciseId === ex.id && x.setIndex === set.setIndex ? { ...x, done } : x)),
      restEndsAt: done && ex.restSeconds > 0 ? Date.now() + ex.restSeconds * 1000 : s.restEndsAt,
    }))
    if (done) { void nativeSuccessFeedback(); speak(zh ? '本组完成，开始休息。' : 'Set complete. Rest now.') }
  }

  const addSet = (ex: Exercise) => setSession((s) => {
    const existing = s.sets.filter((x) => x.exerciseId === ex.id)
    const last = existing[existing.length - 1]
    return { ...s, sets: [...s.sets, { exerciseId: ex.id, setIndex: existing.length, weightKg: last?.weightKg, reps: last?.reps, done: false }] }
  })

  const finish = () => {
    if (!session) return
    const done = session.sets.filter((x) => x.done)
    if (!done.length) return
    const seconds = elapsedSeconds(session)
    const minutes = Math.max(1, Math.round(seconds / 60))
    const completedExerciseIds = workout.exercises.filter((e) => done.some((x) => x.exerciseId === e.id)).map((e) => e.id)
    const logId = uid()
    const entry = {
      id: logId, workoutId: workout.id, title: workout.title,
      startedAt: new Date(session.startedAt).toISOString(), completedAt: new Date().toISOString(),
      duration: minutes, calories: estimateCalories(workout.kind ?? 'strength', minutes, state.profile.weightKg),
      completedExerciseIds, sets: done, notes: session.notes.trim() || undefined, light: session.light,
    }
    update((s) => ({
      ...s,
      activeSession: undefined,
      logs: [entry, ...s.logs],
    }), t('Workout saved — {sets} sets in {min} min', { sets: done.length, min: minutes }))
    track('workout_complete')
    if (shouldWriteWorkouts(state.preferences)) void writeWorkoutToHealth(entry, workout.kind)
    navigate(`/summary/${logId}`, { replace: true })
  }

  const discard = () => {
    if (!confirm(t('Discard this session? Logged sets will be lost.'))) return
    update((s) => ({ ...s, activeSession: undefined }), t('Session discarded'))
  }

  const ready = readiness(state, today())
  const suggestLight = !session && ready && ready.level !== 'green' && (workout.kind ?? 'strength') !== 'mobility'
  const doneCount = session?.sets.filter((x) => x.done).length ?? 0
  const totalSets = session?.sets.length ?? workout.exercises.reduce((n, e) => n + e.sets, 0)

  const nextSet=session?.sets.find(s=>!s.done)
  const focusExercise=workout.exercises.find(e=>e.id===nextSet?.exerciseId)
  const focusVisual=focusExercise?exerciseVisual(focusExercise.id,focusExercise.name):undefined
  return (
    <section className="session-page">
      <Link className="back-link" to="/train"><ArrowLeft />{t('Training plan')}</Link>
      <PageHeader eyebrow={`${t(workout.day)} · ${t('{n} min', { n: workout.duration })}`} title={tc(workout.title)} subtitle={tc(workout.description)} />

      {session ? (
        <div className="session-bar sticky">
          <div><span>{t('Time')}</span><strong>{formatTime(elapsedSeconds(session, now))}</strong></div>
          <button className="secondary-button" onClick={togglePause}>{session.pausedAt ? <><Play />{t('Resume')}</> : <><Pause />{t('Pause')}</>}</button>
          <div><span>{t('Sets')}</span><strong>{doneCount}/{totalSets}</strong></div>
          {session.light && <span className="light-pill"><Feather size={13} />{t('Lighter session')}</span>}
        </div>
      ) : (
        <div className="session-start panel">
          <div><Timer /><span>{t('{n} min', { n: workout.duration })}</span></div>
          <div><Flame /><span>~{estimateCalories(workout.kind ?? 'strength', workout.duration, state.profile.weightKg)} kcal</span></div>
          <div><CheckCircle2 /><span>{t('{n} sets', { n: totalSets })}</span></div>
          {suggestLight ? <>
            <div className="light-offer">
              <Feather size={18} />
              <div><strong>{t(ready.level === 'red' ? 'Recovery is low today ({n}/100)' : 'Recovery is so-so today ({n}/100)', { n: ready.score })}</strong>
                <small>{ready.reasons.slice(0, 2).map((m) => tm(m)).join(' ')} {t('The lighter version does one set less per exercise at about 90% of the load.')}</small></div>
            </div>
            <button className={ready.level === 'red' ? 'primary-button' : 'secondary-button'} onClick={() => start(true)}><Feather size={17} />{t('Start lighter version')}</button>
            <button className={ready.level === 'red' ? 'secondary-button' : 'primary-button'} onClick={() => start()}><Play size={17} fill="currentColor" />{t('Start as planned')}</button>
          </> : <button className="primary-button" onClick={() => start()}><Play size={17} fill="currentColor" />{t('Start workout')}</button>}
          {other && <p className="form-note warn">{t('You have an unfinished "{title}" session. Starting this one will discard it.', { title: tc(other.title) })}</p>}
        </div>
      )}

      {session && restLeft > 0 && (
        <div className="rest-banner" role="timer" aria-live="polite">
          <span>{t('Rest')}</span><strong>{formatTime(restLeft)}</strong>
          <button className="secondary-button small" onClick={() => setSession((s) => ({ ...s, restEndsAt: (s.restEndsAt ?? Date.now()) + 15000 }))}>{t('+15 s')}</button>
          <button className="secondary-button small" onClick={() => setSession((s) => ({ ...s, restEndsAt: undefined }))}>{t('Skip')}</button>
        </div>
      )}

      {session&&<div className="session-mode panel"><div className="segmented"><button type="button" className={!focusMode?'active':''} aria-pressed={!focusMode} onClick={()=>setFocusMode(false)}>{zh?'全部动作':'All exercises'}</button><button type="button" className={focusMode?'active':''} aria-pressed={focusMode} onClick={()=>setFocusMode(true)}>{zh?'专注训练':'Focus mode'}</button></div>{voiceAvailable()&&<label className="voice-option"><input type="checkbox" checked={voice} onChange={e=>{setVoice(e.target.checked);setVoiceError('');if(e.target.checked)void speakCue(zh?'语音指导已开启':'Voice cues enabled',zh?'zh-CN':'en-US').catch(()=>{setVoice(false);setVoiceError(zh?'语音不可用':'Voice unavailable')});else stopCue()}}/>{zh?'语音提示':'Voice cues'}</label>}{voiceError&&<p role="alert">{voiceError}</p>}</div>}
      {session&&focusMode&&focusExercise&&nextSet&&<div className="panel focus-workout"><small>{zh?'当前动作':'CURRENT EXERCISE'} · {doneCount}/{totalSets}</small><h2>{exName(focusExercise.id,focusExercise.name)}</h2><p>{zh?'第':'Set'} {nextSet.setIndex+1} · {tc(focusExercise.reps)}</p>{focusVisual&&<div className="focus-demo"><ExerciseDemo family={focusVisual.family} group={focusVisual.group} name={exName(focusExercise.id,focusExercise.name)} exerciseId={focusExercise.id} controls={false}/></div>}<div className="focus-values">{focusExercise.weighted&&<label>{wUnit(unit)}<input aria-label={zh?'重量':'Weight'} type="number" inputMode="decimal" min={0} value={nextSet.weightKg===undefined?'':toDisplayWeight(nextSet.weightKg,unit)} onChange={e=>editSet(focusExercise.id,nextSet.setIndex,{weightKg:e.target.value===''?undefined:Math.max(0,fromDisplayWeight(Number(e.target.value),unit))})}/></label>}<label>{zh?'次数':'Reps'}<input aria-label={zh?'次数':'Reps'} type="number" inputMode="numeric" min={0} max={200} value={nextSet.reps??''} onChange={e=>editSet(focusExercise.id,nextSet.setIndex,{reps:e.target.value===''?undefined:Math.max(0,Math.min(200,Number(e.target.value)))})}/></label></div><button className="secondary-button" onClick={()=>setGuide(focusExercise)}><Info size={16}/>{zh?'动作指导':'Exercise guide'}</button><button className="primary-button wide focus-complete" onClick={()=>toggleSet(focusExercise,nextSet)}><Check size={22}/>{zh?'完成本组':'Complete set'}</button></div>}
      {session&&focusMode&&!nextSet&&<div className="panel focus-workout"><h2>{zh?'全部训练组已完成':'All sets complete'}</h2><button className="primary-button wide" onClick={finish}>{zh?'保存训练':'Save workout'}</button></div>}
      <div className="exercise-blocks" hidden={Boolean(session&&focusMode)}>
        {workout.exercises.map((ex, i) => {
          const sug = suggestions.get(ex.id)
          const sets = session?.sets.filter((x) => x.exerciseId === ex.id) ?? []
          return (
            <div className="panel exercise-block" key={ex.id}>
              <div className="exercise-head">
                <span className="exercise-number">{sets.length && sets.every((x) => x.done) ? <Check /> : i + 1}</span>
                <ExerciseThumb id={ex.id} name={exName(ex.id, ex.name)} size="md" />
                <div><button className="ex-link title" onClick={() => setGuide(ex)}>{exName(ex.id, ex.name)}<Info size={15} /></button><small>{tc(ex.category)} · {ex.sets} × {tc(ex.reps)} · {t('{n}s rest', { n: ex.restSeconds })}</small></div>
              </div>
              {sug && (
                <p className="overload-tip"><TrendingUp size={15} /><span>
                  {sug.last && <span>{t('Last:')} {sug.last.map((s) => (s.weightKg ? `${toDisplayWeight(s.weightKg, unit)}×${s.reps ?? '?'}` : `${s.reps ?? '?'}`)).join(', ')}. </span>}
                  {tm({ text: sug.message.text, params: { ...sug.message.params, w: sug.message.wKg !== undefined ? fmtWeight(sug.message.wKg, unit) : '', inc: sug.message.incKg !== undefined ? fmtWeight(sug.message.incKg, unit) : '' } })}
                </span></p>
              )}
              {session && (
                <div className={`set-table${ex.weighted ? ' weighted' : ''}`} role="table" aria-label={t('{name} sets', { name: exName(ex.id, ex.name) })}>
                  <div className="set-row head" role="row"><span>{t('Set')}</span>{ex.weighted && <span>{wUnit(unit)}</span>}<span>{t('Reps')}</span><span>RPE</span><span /></div>
                  {sets.map((s) => (
                    <div className={`set-row${s.done ? ' done' : ''}`} role="row" key={s.setIndex}>
                      <span>{s.setIndex + 1}</span>
                      {ex.weighted && <input aria-label={t('Set {n} weight', { n: s.setIndex + 1 })} type="number" inputMode="decimal" step={unit === 'imperial' ? 5 : 2.5} min={0} value={s.weightKg !== undefined ? toDisplayWeight(s.weightKg, unit) : ''} onChange={(e) => editSet(ex.id, s.setIndex, { weightKg: e.target.value === '' ? undefined : Math.round(fromDisplayWeight(Number(e.target.value), unit) * 100) / 100 })} />}
                      <input aria-label={t('Set {n} reps', { n: s.setIndex + 1 })} type="number" inputMode="numeric" min={0} max={200} value={s.reps ?? ''} onChange={(e) => editSet(ex.id, s.setIndex, { reps: e.target.value === '' ? undefined : Number(e.target.value) })} />
                      <select aria-label={t('Set {n} effort (RPE)', { n: s.setIndex + 1 })} value={s.rpe ?? ''} onChange={(e) => editSet(ex.id, s.setIndex, { rpe: e.target.value ? Number(e.target.value) : undefined })}>
                        <option value="">–</option>{[6, 7, 8, 9, 10].map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <button className={`set-check${s.done ? ' on' : ''}`} aria-pressed={s.done} aria-label={t(s.done ? 'Mark set {n} not done' : 'Mark set {n} done', { n: s.setIndex + 1 })} onClick={() => toggleSet(ex, s)}><Check /></button>
                    </div>
                  ))}
                  <button className="link-button" onClick={() => addSet(ex)}><Plus size={14} />{t('Add set')}</button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {session && <>
        <label className="notes-field">{t('Session notes')}<textarea placeholder={t('How did it feel? Any pain or form cues?')} value={session.notes} onChange={(e) => setSession((s) => ({ ...s, notes: e.target.value.slice(0, 500) }))} maxLength={500} /></label>
        <div className="session-actions">
          <button className="secondary-button danger" onClick={discard}><X size={17} />{t('Discard')}</button>
          <button className="primary-button finish-button" disabled={!doneCount} onClick={finish}><CheckCircle2 />{t('Finish and save')}</button>
        </div>
      </>}
      {guide && <ExerciseDetailSheet exercise={guide} onClose={() => setGuide(undefined)} />}
    </section>
  )
}
