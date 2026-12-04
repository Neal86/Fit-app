import { useRef, useState } from 'react'
import { CloudUpload, Download, LogOut, RefreshCw, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useStore } from '../storeContext'
import { Modal, PageHeader, SectionTitle, Segmented, Toggle } from '../components/ui'
import { AuthForm } from '../components/AuthForm'
import { createInitialState } from '../data'
import { mergeStates, migrate } from '../lib/storage'
import { generatePlan } from '../lib/training'
import { ACTIVITY_LABEL, dailyTargets } from '../lib/nutrition'
import { today } from '../lib/dates'
import { fromDisplayHeight, fromDisplayWeight, hUnit, toDisplayHeight, toDisplayWeight, wUnit } from '../lib/units'
import { isNativeApp, scheduleReminders } from '../native'
import type { ActivityLevel, Equipment, Goal, Level, Profile } from '../types'

const TRAINING_KEYS: (keyof Profile)[] = ['goal', 'level', 'weeklyTarget', 'equipment', 'sessionMinutes']

export default function ProfilePage() {
  const { state, update, replace, session, syncStatus, syncError, syncNow, signOut, deleteAccount, notify } = useStore()
  const [form, setForm] = useState(state.profile)
  const [deleting, setDeleting] = useState(false)
  const [password, setPassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setForm((f) => ({ ...f, [k]: v }))
  const unit = form.unit
  const bmi = form.weightKg / (form.heightCm / 100) ** 2
  const targets = dailyTargets(form)
  const thisYear = new Date().getFullYear()

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const trainingChanged = TRAINING_KEYS.some((k) => form[k] !== state.profile[k])
    const regenerate = trainingChanged && confirm('Your training settings changed. Build a new weekly plan to match? (History is kept.)')
    const weightChanged = Math.abs(form.weightKg - state.profile.weightKg) >= 0.05
    update((s) => ({
      ...s,
      profile: { ...form, name: form.name.trim() || s.profile.name },
      workouts: regenerate ? generatePlan(form) : s.workouts,
      planSource: regenerate ? 'generated' : s.planSource,
      weightHistory: weightChanged ? [...s.weightHistory.filter((w) => w.date !== today()), { id: `w-${Date.now()}`, date: today(), weightKg: Math.round(form.weightKg * 10) / 10 }].sort((a, b) => a.date.localeCompare(b.date)) : s.weightHistory,
    }), regenerate ? 'Profile saved and plan rebuilt' : 'Profile saved')
  }

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `fitflow-backup-${today()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const importData = async (file?: File) => {
    if (!file) return
    try {
      const parsed = migrate(JSON.parse(await file.text()))
      if (!parsed) { alert('This file is not a FitFlow backup. Nothing was changed.'); return }
      const mergeIt = confirm('Merge the backup with your current data?\n\nOK = merge (keeps both)\nCancel = choose replace instead')
      if (mergeIt) { replace(mergeStates(state, { ...parsed, updatedAt: Date.now() }), 'Backup merged'); return }
      if (confirm('Replace ALL current data with the backup? This cannot be undone.')) { replace(parsed, 'Backup restored'); setForm(parsed.profile) }
    } catch {
      alert('This file could not be read. Nothing was changed.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const reset = () => {
    if (!confirm('Reset all FitFlow data on this device? Export a backup first if you want to keep it.')) return
    const fresh = createInitialState()
    replace({ ...fresh, deleted: [...state.deleted, ...state.logs.map((l) => l.id), ...state.foodLog.map((f) => f.id), ...state.weightHistory.map((w) => w.id)] }, 'App reset')
  }

  const setPref = <K extends keyof typeof state.preferences>(k: K, v: (typeof state.preferences)[K], message = 'Preference updated') => update((s) => ({ ...s, preferences: { ...s.preferences, [k]: v } }), message)

  const toggleReminders = async (on: boolean) => {
    const ok = await scheduleReminders(on, state.workouts, state.preferences.reminderTime)
    if (on && !ok) { notify('Notifications are blocked. Enable them in system settings.'); return }
    setPref('remindersEnabled', on, on ? 'Workout reminders on' : 'Reminders off')
  }

  const doDelete = async () => {
    setDeleteError('')
    try { await deleteAccount(password); setDeleting(false); setPassword('') } catch (err) { setDeleteError((err as Error).message) }
  }

  return (
    <section>
      <PageHeader eyebrow="Account" title="Profile & settings" subtitle="Your body stats, goal, sync and data." />
      <div className="profile-layout">
        <form className="panel form" onSubmit={save}>
          <label>Name<input required maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
          <div className="field"><span>Units</span><Segmented label="Units" value={unit} onChange={(v) => set('unit', v)} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / in' }]} /></div>
          <div className="field"><span>Sex</span><Segmented label="Sex" value={form.sex} onChange={(v) => set('sex', v)} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} /></div>
          <label>Birth year<input type="number" min={thisYear - 100} max={thisYear - 13} value={form.birthYear} onChange={(e) => set('birthYear', Number(e.target.value))} /></label>
          <label>Height ({hUnit(unit)})<input type="number" value={toDisplayHeight(form.heightCm, unit)} onChange={(e) => set('heightCm', fromDisplayHeight(Number(e.target.value), unit))} /></label>
          <label>Weight ({wUnit(unit)})<input type="number" step=".1" value={toDisplayWeight(form.weightKg, unit)} onChange={(e) => set('weightKg', fromDisplayWeight(Number(e.target.value), unit))} /></label>
          <label>Goal<select value={form.goal} onChange={(e) => set('goal', e.target.value as Goal)}><option>Build muscle</option><option>Lose fat</option><option>Improve endurance</option><option>Stay active</option></select></label>
          <label>Daily activity<select value={form.activityLevel} onChange={(e) => set('activityLevel', e.target.value as ActivityLevel)}>{(Object.keys(ACTIVITY_LABEL) as ActivityLevel[]).map((k) => <option key={k} value={k}>{ACTIVITY_LABEL[k]}</option>)}</select></label>
          <label>Target weight ({wUnit(unit)})<input type="number" step=".1" value={form.targetWeightKg ? toDisplayWeight(form.targetWeightKg, unit) : ''} onChange={(e) => set('targetWeightKg', e.target.value ? fromDisplayWeight(Number(e.target.value), unit) : undefined)} /></label>
          <label>Target date<input type="date" min={today()} value={form.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} /></label>
          <label>Experience<select value={form.level} onChange={(e) => set('level', e.target.value as Level)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <label>Equipment<select value={form.equipment} onChange={(e) => set('equipment', e.target.value as Equipment)}><option value="gym">Full gym</option><option value="dumbbells">Dumbbells at home</option><option value="bodyweight">No equipment</option></select></label>
          <label>Sessions per week<input type="number" min={1} max={7} value={form.weeklyTarget} onChange={(e) => set('weeklyTarget', Math.max(1, Math.min(7, Number(e.target.value))))} /></label>
          <label>Minutes per session<select value={form.sessionMinutes} onChange={(e) => set('sessionMinutes', Number(e.target.value))}>{[20, 30, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
          <button className="primary-button wide" type="submit">Save profile</button>
        </form>
        <aside className="panel profile-summary">
          <div className="avatar">{(form.name || 'U').slice(0, 1).toUpperCase()}</div>
          <h2>{form.name}</h2>
          <p>{form.level} · {form.goal}</p>
          <div><span>Daily calories</span><strong>{targets.kcal.toLocaleString()} kcal</strong></div>
          <div><span>Protein</span><strong>{targets.protein} g</strong></div>
          <div><span>Maintenance</span><strong>{targets.tdee.toLocaleString()} kcal</strong></div>
          <div><span>BMI</span><strong>{Number.isFinite(bmi) ? bmi.toFixed(1) : '—'}</strong></div>
          <p className="form-note">BMI and calorie targets are estimates, not medical advice.</p>
        </aside>
      </div>

      <div className="settings-grid">
        <div className="panel">
          <SectionTitle title="Account & sync" subtitle={session ? session.email : 'Optional — back up and use on several devices'} />
          {session ? (
            <div className="account-box">
              <p className={`sync-line ${syncStatus}`}>{syncStatus === 'synced' ? 'All changes backed up.' : syncStatus === 'syncing' ? 'Syncing…' : syncStatus === 'offline' ? 'Offline. Changes are saved here and will sync later.' : syncStatus === 'error' ? `Sync paused: ${syncError ?? 'unknown error'}` : ''}</p>
              <div className="data-actions">
                <button className="secondary-button" onClick={() => void syncNow()}><RefreshCw size={16} />Sync now</button>
                <button className="secondary-button" onClick={() => void signOut()}><LogOut size={16} />Sign out</button>
                <button className="secondary-button danger" onClick={() => setDeleting(true)}><Trash2 size={16} />Delete account</button>
              </div>
            </div>
          ) : <AuthForm />}
        </div>

        <div className="panel">
          <SectionTitle title="Preferences" />
          <Toggle label="Reduce motion" checked={state.preferences.reducedMotion} onChange={(v) => setPref('reducedMotion', v)} />
          <Toggle label="Sound when rest ends" checked={state.preferences.soundEnabled} onChange={(v) => setPref('soundEnabled', v)} />
          {isNativeApp() && <>
            <Toggle label="Workout reminders" hint="On your planned training days" checked={state.preferences.remindersEnabled} onChange={(v) => void toggleReminders(v)} />
            {state.preferences.remindersEnabled && <label className="inline-field">Reminder time<input type="time" value={state.preferences.reminderTime} onChange={(e) => { setPref('reminderTime', e.target.value); void scheduleReminders(true, state.workouts, e.target.value) }} /></label>}
          </>}
          <label className="inline-field">Daily water goal (L)<input type="number" min={0.5} max={6} step={0.25} value={state.preferences.waterTargetMl / 1000} onChange={(e) => setPref('waterTargetMl', Math.round(Number(e.target.value) * 1000))} /></label>
        </div>

        <div className="panel">
          <SectionTitle title="Your data" subtitle="Portable and under your control" />
          <div className="data-actions">
            <button className="secondary-button" onClick={exportData}><Download size={16} />Export backup</button>
            <button className="secondary-button" onClick={() => fileRef.current?.click()}><Upload size={16} />Import backup</button>
            <input ref={fileRef} hidden type="file" accept="application/json,.json" onChange={(e) => void importData(e.target.files?.[0])} />
            <button className="secondary-button danger" onClick={reset}><RotateCcw size={16} />Reset app</button>
          </div>
          {!session && <p className="form-note"><CloudUpload size={14} /> Without an account, data lives only in this browser or app. Export backups regularly.</p>}
        </div>
      </div>

      {deleting && <Modal title="Delete account" onClose={() => setDeleting(false)}>
        <p>This permanently deletes your account and all cloud data. Data on this device stays unless you reset the app.</p>
        <label className="form"><span>Confirm with your password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></span></label>
        {deleteError && <p className="form-note warn" role="alert">{deleteError}</p>}
        <div className="modal-actions"><button className="secondary-button" onClick={() => setDeleting(false)}>Cancel</button><button className="primary-button danger-fill" disabled={!password} onClick={() => void doDelete()}>Delete permanently</button></div>
      </Modal>}
    </section>
  )
}
