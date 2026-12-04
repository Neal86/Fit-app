import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Dumbbell, Pencil, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { useStore } from '../storeContext'
import { Empty, Modal, PageHeader, SectionTitle } from '../components/ui'
import { EXERCISES, WEEKDAYS, estimateCalories, generatePlan, sanitizePlan } from '../lib/training'
import { coachContext } from '../lib/progress'
import { api } from '../lib/api'
import type { Exercise, Workout } from '../types'

export default function Train() {
  const { state, update, session, ai } = useStore()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Workout>()
  const [aiOpen, setAiOpen] = useState(false)
  const p = state.profile
  const order = (w: Workout) => (WEEKDAYS.indexOf(w.day) + 6) % 7
  const workouts = [...state.workouts].sort((a, b) => order(a) - order(b))
  const filtered = workouts.filter((w) => `${w.title} ${w.day} ${w.exercises.map((e) => e.name).join(' ')}`.toLowerCase().includes(query.toLowerCase()))

  const regenerate = () => {
    if (!confirm('Replace your current plan with a new one based on your profile? Your workout history is kept.')) return
    update((s) => ({ ...s, workouts: generatePlan(s.profile), planSource: 'generated' }), 'New plan generated')
  }

  return (
    <section>
      <PageHeader eyebrow="Training plan" title="Your week" subtitle={`${p.weeklyTarget} sessions · ${p.goal} · ${p.equipment === 'gym' ? 'Full gym' : p.equipment === 'dumbbells' ? 'Dumbbells' : 'No equipment'}${state.planSource === 'ai' ? ' · built by AI coach' : ''}`}
        action={<div className="header-actions">
          <button className="secondary-button" onClick={regenerate}><RefreshCw size={17} />Regenerate</button>
          <button className="primary-button" onClick={() => setAiOpen(true)}><Sparkles size={17} />AI plan</button>
        </div>} />
      <div className="toolbar"><input aria-label="Search workouts" placeholder="Search workouts or exercises…" value={query} onChange={(e) => setQuery(e.target.value)} /><span>{filtered.length} sessions</span></div>
      <div className="cards-grid">
        {filtered.map((w) => (
          <div key={w.id} className="workout-card">
            <Link to={`/train/${w.id}`} className="card-link" aria-label={`Open ${w.title}`} />
            <div className="card-top"><div className="card-icon"><Dumbbell /></div><span className="difficulty">{w.kind === 'conditioning' ? 'Conditioning' : w.kind === 'mobility' ? 'Recovery' : w.difficulty}</span></div>
            <span>{w.day}</span>
            <h3>{w.title}</h3>
            <p>{w.description}</p>
            <ul className="exercise-preview">{w.exercises.slice(0, 4).map((e) => <li key={e.id}>{e.name} <small>{e.sets}×{e.reps}</small></li>)}{w.exercises.length > 4 && <li className="muted">+{w.exercises.length - 4} more</li>}</ul>
            <div className="card-meta"><span>{w.duration} min · ~{estimateCalories(w.kind ?? 'strength', w.duration, p.weightKg)} kcal</span><button className="icon-button" aria-label={`Edit ${w.title}`} onClick={() => setEditing(structuredClone(w))}><Pencil /></button></div>
          </div>
        ))}
      </div>
      {!filtered.length && <Empty title="No workouts found" text="Try a different search or regenerate your plan." />}
      {editing && <EditWorkout workout={editing} onClose={() => setEditing(undefined)} onSave={(w) => { update((s) => ({ ...s, workouts: s.workouts.map((x) => (x.id === w.id ? w : x)) }), 'Workout updated'); setEditing(undefined) }} onDelete={() => { if (state.workouts.length <= 1) return; update((s) => ({ ...s, workouts: s.workouts.filter((x) => x.id !== editing.id) }), 'Workout removed'); setEditing(undefined) }} />}
      {aiOpen && <AiPlanDialog signedIn={!!session} enabled={ai.enabled} onClose={() => setAiOpen(false)} onApply={(workouts) => { update((s) => ({ ...s, workouts, planSource: 'ai' }), 'AI plan applied'); setAiOpen(false) }} context={() => coachContext(state)} token={session?.token} weightKg={p.weightKg} level={p.level} />}
    </section>
  )
}

function EditWorkout({ workout, onClose, onSave, onDelete }: { workout: Workout; onClose: () => void; onSave: (w: Workout) => void; onDelete: () => void }) {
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
    <Modal title="Edit workout" onClose={onClose} wide>
      <div className="form">
        <label>Name<input value={w.title} maxLength={50} onChange={(e) => setW({ ...w, title: e.target.value })} /></label>
        <label>Day<select value={w.day} onChange={(e) => setW({ ...w, day: e.target.value })}>{WEEKDAYS.map((d) => <option key={d}>{d}</option>)}</select></label>
      </div>
      <div className="edit-list">
        {w.exercises.map((e, i) => (
          <div key={e.id} className="edit-row">
            <strong>{e.name}</strong>
            <label>Sets<input type="number" min={1} max={10} value={e.sets} onChange={(ev) => setEx(i, { sets: Math.max(1, Math.min(10, Number(ev.target.value))) })} /></label>
            <label>Reps<input value={e.reps} maxLength={20} onChange={(ev) => setEx(i, { reps: ev.target.value })} /></label>
            <label>Rest s<input type="number" min={0} max={300} step={15} value={e.restSeconds} onChange={(ev) => setEx(i, { restSeconds: Number(ev.target.value) })} /></label>
            <button className="icon-button danger" aria-label={`Remove ${e.name}`} onClick={() => setW({ ...w, exercises: w.exercises.filter((_, j) => j !== i) })}><Trash2 /></button>
          </div>
        ))}
      </div>
      <div className="add-row">
        <select aria-label="Add exercise" value={adding} onChange={(e) => setAdding(e.target.value)}>
          <option value="">Add an exercise…</option>
          {EXERCISES.filter((e) => !w.exercises.some((x) => x.id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.name} — {e.category}</option>)}
        </select>
        <button className="secondary-button" onClick={add} disabled={!adding}><Plus size={16} />Add</button>
      </div>
      <div className="modal-actions">
        <button className="secondary-button danger" onClick={() => { if (confirm('Remove this workout from your plan?')) onDelete() }}><Trash2 size={16} />Remove workout</button>
        <button className="primary-button" disabled={!w.exercises.length || !w.title.trim()} onClick={() => onSave(w)}>Save</button>
      </div>
    </Modal>
  )
}

function AiPlanDialog({ signedIn, enabled, onClose, onApply, context, token, weightKg, level }: { signedIn: boolean; enabled: boolean; onClose: () => void; onApply: (w: Workout[]) => void; context: () => unknown; token?: string; weightKg: number; level: Workout['difficulty'] }) {
  const [request, setRequest] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ workouts: Workout[]; summary?: string }>()

  const run = async () => {
    if (!token) return
    setBusy(true); setError(''); setResult(undefined)
    try {
      const res = await api.aiPlan(token, context(), request.trim())
      const workouts = sanitizePlan(res.workouts, { weightKg, level })
      if (!workouts) throw new Error('The AI returned a plan we could not use. Try again or rephrase.')
      setResult({ workouts, summary: res.summary })
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <Modal title="AI training plan" onClose={onClose} wide>
      {!signedIn ? <p className="form-note">Sign in from <Link to="/profile" onClick={onClose}>Profile</Link> to use the AI coach.</p>
        : !enabled ? <p className="form-note">The AI coach is not configured on this server yet.</p>
          : <>
            <p className="muted">The coach uses your profile, goal, equipment and recent sessions. Add anything else it should know.</p>
            <textarea className="ai-input" rows={3} maxLength={600} placeholder="e.g. Sore left knee, avoid deep squats. I'd like a short Saturday cardio session." value={request} onChange={(e) => setRequest(e.target.value)} />
            {error && <p className="form-note warn" role="alert">{error}</p>}
            <div className="modal-actions"><button className="primary-button" onClick={run} disabled={busy}>{busy ? <><RefreshCw className="spin" size={16} />Building…</> : <><Bot size={16} />Build my plan</>}</button></div>
            {result && <div className="ai-result">
              {result.summary && <p>{result.summary}</p>}
              <SectionTitle title="Proposed week" subtitle={`${result.workouts.length} sessions`} />
              {result.workouts.map((w) => <div key={w.id} className="ai-workout"><strong>{w.day} — {w.title}</strong><small>{w.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`).join(' · ')}</small></div>)}
              <p className="form-note">If you have pain or an injury, get it checked by a professional. The AI can make mistakes.</p>
              <div className="modal-actions"><button className="secondary-button" onClick={() => setResult(undefined)}>Discard</button><button className="primary-button" onClick={() => onApply(result.workouts)}>Use this plan</button></div>
            </div>}
          </>}
    </Modal>
  )
}
