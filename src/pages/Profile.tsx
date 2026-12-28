import { WatchSettings } from '../components/WatchCompanion'
import { PwaInstallLink } from '../components/Pwa'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, CloudUpload, Download, EyeOff, FileSpreadsheet, HeartPulse, LogOut, MailCheck, MailWarning, RefreshCw, RotateCcw, Sparkles, Trash2, Upload, UserPlus, X } from 'lucide-react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Modal, PageHeader, SectionTitle, Segmented, Toggle } from '../components/ui'
import { AuthForm } from '../components/AuthForm'
import { createInitialState } from '../data'
import { mergeStates, migrate } from '../lib/storage'
import { generatePlan } from '../lib/training'
import { ACTIVITY_LABEL, dailyTargets } from '../lib/nutrition'
import { today } from '../lib/dates'
import { toCsv } from '../lib/csv'
import { api } from '../lib/api'
import { connectHealth, healthAvailable } from '../lib/health'
import { requestWorkoutWrite, shouldWriteWorkouts } from '../lib/healthWrite'
import { diagnosticsEnabled, setDiagnostics, track, VERSION } from '../lib/telemetry'
import { fromDisplayHeight, fromDisplayWeight, hUnit, toDisplayHeight, toDisplayWeight, wUnit } from '../lib/units'
import { isNativeApp, scheduleReminders } from '../native'
import type { ActivityLevel, Equipment, Goal, Language, Level, Profile, Theme } from '../types'

const TRAINING_KEYS: (keyof Profile)[] = ['goal', 'level', 'weeklyTarget', 'equipment', 'sessionMinutes']

export default function ProfilePage() {
  const { state, update, replace, session, syncStatus, syncError, syncNow, signOut, deleteAccount, notify, account, isPro, billing, refreshAccount } = useStore()
  const { t, tc, lang, locale } = useI18n()
  const [diagnostics, setEnabled] = useState(diagnosticsEnabled)
  const [form, setForm] = useState(state.profile)
  const [deleting, setDeleting] = useState(false)
  const [password, setPassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [healthOk, setHealthOk] = useState(false)
  const [resent, setResent] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setForm((f) => ({ ...f, [k]: v }))
  const unit = form.unit
  const bmi = form.weightKg / (form.heightCm / 100) ** 2
  const targets = dailyTargets(form)
  const thisYear = new Date().getFullYear()

  useEffect(() => { void healthAvailable().then(setHealthOk) }, [])
  // Keep the form in step with changes from sync or health import.
  useEffect(() => { setForm(state.profile) }, [state.profile])

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const trainingChanged = TRAINING_KEYS.some((k) => form[k] !== state.profile[k])
    const regenerate = trainingChanged && confirm(t('Your training settings changed. Build a new weekly plan to match? (History is kept.)'))
    const weightChanged = Math.abs(form.weightKg - state.profile.weightKg) >= 0.05
    update((s) => ({
      ...s,
      profile: { ...form, name: form.name.trim() || s.profile.name },
      workouts: regenerate ? generatePlan(form) : s.workouts,
      planSource: regenerate ? 'generated' : s.planSource,
      weightHistory: weightChanged ? [...s.weightHistory.filter((w) => w.date !== today()), { id: `w-${Date.now()}`, date: today(), weightKg: Math.round(form.weightKg * 10) / 10 }].sort((a, b) => a.date.localeCompare(b.date)) : s.weightHistory,
    }), regenerate ? t('Profile saved and plan rebuilt') : t('Profile saved'))
  }

  const download = (content: string, name: string, type: string) => {
    const blob = new Blob([content], { type })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const exportData = () => download(JSON.stringify(state, null, 2), `oakifit-backup-${today()}.json`, 'application/json')
  const exportCsv = (kind: 'food' | 'workouts' | 'weight') => {
    // BOM so Excel opens UTF-8 (Chinese food names) correctly.
    download('\ufeff' + toCsv(state, kind), `oakifit-${kind}-${today()}.csv`, 'text/csv;charset=utf-8')
    track('csv_export')
  }

  const [familyEmail, setFamilyEmail] = useState('')
  const [familyBusy, setFamilyBusy] = useState(false)
  const addMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session || !familyEmail.trim()) return
    setFamilyBusy(true)
    try { await api.familyAdd(session.token, familyEmail.trim(), lang); setFamilyEmail(''); notify(t('Added. They get Pro when they sign in with that email.')); await refreshAccount() }
    catch (err) { notify(t((err as Error).message)) } finally { setFamilyBusy(false) }
  }
  const removeMember = async (email: string) => {
    if (!session || !confirm(t('Remove {email} from your family plan?', { email }))) return
    try { await api.familyRemove(session.token, email); await refreshAccount() } catch (err) { notify(t((err as Error).message)) }
  }

  const importData = async (file?: File) => {
    if (!file) return
    try {
      const parsed = migrate(JSON.parse(await file.text()))
      if (!parsed) { alert(t('This file is not an okifit backup. Nothing was changed.')); return }
      const mergeIt = confirm(t('Merge the backup with your current data?\n\nOK = merge (keeps both)\nCancel = choose replace instead'))
      if (mergeIt) { replace(mergeStates(state, { ...parsed, updatedAt: Date.now() }), t('Backup merged')); return }
      if (confirm(t('Replace ALL current data with the backup? This cannot be undone.'))) { replace(parsed, t('Backup restored')); setForm(parsed.profile) }
    } catch {
      alert(t('This file could not be read. Nothing was changed.'))
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const reset = () => {
    if (!confirm(t('Reset all okifit data on this device? Export a backup first if you want to keep it.'))) return
    const fresh = createInitialState()
    replace({ ...fresh, preferences: { ...fresh.preferences, language: state.preferences.language } }, t('App reset'))
  }

  const setPref = <K extends keyof typeof state.preferences>(k: K, v: (typeof state.preferences)[K], message = t('Preference updated')) => update((s) => ({ ...s, preferences: { ...s.preferences, [k]: v } }), message)

  const setLanguage = (v: Language) => {
    update((s) => ({ ...s, preferences: { ...s.preferences, language: v } }))
    if (v !== 'auto') track(v === 'zh' ? 'lang_zh' : v === 'es' ? 'lang_es' : 'lang_en')
  }

  const toggleReminders = async (on: boolean) => {
    const ok = await scheduleReminders(on, state.workouts.map((w) => ({ ...w, title: tc(w.title) })), state.preferences.reminderTime, (lang === 'zh' ? 'zh' : 'en'))
    if (on && !ok) { notify(t('Notifications are blocked. Enable them in system settings.')); return }
    setPref('remindersEnabled', on, on ? t('Workout reminders on') : t('Reminders off'))
  }

  const toggleHealth = async (on: boolean) => {
    if (on) {
      const ok = await connectHealth().catch(() => false)
      if (!ok) { notify(t('Health access was not granted. You can allow it in system settings.')); return }
      track('health_connected')
      if (state.preferences.healthWriteWorkouts !== false) void requestWorkoutWrite()
    }
    setPref('healthSync', on, on ? t('Health data connected') : t('Health data disconnected'))
  }

  const toggleHealthWrite = async (on: boolean) => {
    if (on) await requestWorkoutWrite()
    setPref('healthWriteWorkouts', on, on ? t('Workouts will be saved to your health app') : t('Workouts will no longer be saved to your health app'))
  }

  const resend = async () => {
    if (!session) return
    try { await api.resendVerification(session.token, lang); setResent(true) } catch (err) { notify(t((err as Error).message)) }
  }

  const manage = async () => {
    if (!session) return
    try { window.location.href = (await api.portal(session.token)).url } catch (err) { notify(t((err as Error).message)) }
  }
  const plan = account?.plan
  const fmtDate = (ms?: number) => (ms ? new Date(ms).toLocaleDateString(locale, { dateStyle: 'medium' }) : '')

  const doDelete = async () => {
    setDeleteError('')
    try { await deleteAccount(password); setDeleting(false); setPassword('') } catch (err) { setDeleteError(t((err as Error).message)) }
  }

  return (
    <section>
      <Link className="secondary-button" to="/community">{t('Achievements & friends')}</Link>
      <PageHeader eyebrow={t('Account')} title={t('Profile & settings')} subtitle={t('Your body stats, goal, sync and data.')} />
      <div className="profile-layout">
        <form className="panel form" onSubmit={save}>
          <label>{t('Name')}<input required maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value)} /></label>
          <div className="field"><span>{t('Units')}</span><Segmented label={t('Units')} value={unit} onChange={(v) => set('unit', v)} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / in' }]} /></div>
          <div className="field"><span>{t('Sex')}</span><Segmented label={t('Sex')} value={form.sex} onChange={(v) => set('sex', v)} options={[{ value: 'female', label: t('Female') }, { value: 'male', label: t('Male') }]} /></div>
          <label>{t('Birth year')}<input type="number" min={thisYear - 100} max={thisYear - 13} value={form.birthYear} onChange={(e) => set('birthYear', Number(e.target.value))} /></label>
          <label>{t('Height ({u})', { u: hUnit(unit) })}<input type="number" value={toDisplayHeight(form.heightCm, unit)} onChange={(e) => set('heightCm', fromDisplayHeight(Number(e.target.value), unit))} /></label>
          <label>{t('Weight ({u})', { u: wUnit(unit) })}<input type="number" step=".1" value={toDisplayWeight(form.weightKg, unit)} onChange={(e) => set('weightKg', fromDisplayWeight(Number(e.target.value), unit))} /></label>
          <label>{t('Goal')}<select value={form.goal} onChange={(e) => set('goal', e.target.value as Goal)}>{(['Build muscle', 'Lose fat', 'Improve endurance', 'Stay active'] as const).map((g) => <option key={g} value={g}>{t(g)}</option>)}</select></label>
          <label>{t('Daily activity')}<select value={form.activityLevel} onChange={(e) => set('activityLevel', e.target.value as ActivityLevel)}>{(Object.keys(ACTIVITY_LABEL) as ActivityLevel[]).map((k) => <option key={k} value={k}>{t(ACTIVITY_LABEL[k])}</option>)}</select></label>
          <label>{t('Target weight ({u})', { u: wUnit(unit) })}<input type="number" step=".1" value={form.targetWeightKg ? toDisplayWeight(form.targetWeightKg, unit) : ''} onChange={(e) => set('targetWeightKg', e.target.value ? fromDisplayWeight(Number(e.target.value), unit) : undefined)} /></label>
          <label>{t('Target date')}<input type="date" min={today()} value={form.targetDate ?? ''} onChange={(e) => set('targetDate', e.target.value || undefined)} /></label>
          <label>{t('Experience')}<select value={form.level} onChange={(e) => set('level', e.target.value as Level)}>{(['Beginner', 'Intermediate', 'Advanced'] as const).map((l) => <option key={l} value={l}>{t(l)}</option>)}</select></label>
          <label>{t('Equipment')}<select value={form.equipment} onChange={(e) => set('equipment', e.target.value as Equipment)}><option value="gym">{t('Full gym')}</option><option value="dumbbells">{t('Dumbbells at home')}</option><option value="bodyweight">{t('No equipment')}</option></select></label>
          <label>{t('Sessions per week')}<input type="number" min={1} max={7} value={form.weeklyTarget} onChange={(e) => set('weeklyTarget', Math.max(1, Math.min(7, Number(e.target.value))))} /></label>
          <label className="check-label span-2"><input type="checkbox" checked={form.cycleCalories !== false} onChange={(e) => set('cycleCalories', e.target.checked)} /> <span>{t('Eat more on training days, less on rest days')}<small>{t('Same weekly total. Extra carbs fuel your sessions.')}</small></span></label>
          <label className="check-label span-2"><input type="checkbox" checked={!!form.glp1} onChange={(e) => set('glp1', e.target.checked || undefined)} /> <span>{t('I take a GLP-1 medication (e.g. semaglutide, tirzepatide)')}<small>{t('Protein-first targets and coaching to protect muscle. okifit never gives dosing advice.')}</small></span></label>
          <label>{t('Minutes per session')}<select value={form.sessionMinutes} onChange={(e) => set('sessionMinutes', Number(e.target.value))}>{[20, 30, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{t('{n} min', { n: m })}</option>)}</select></label>
          <button className="primary-button wide" type="submit">{t('Save profile')}</button>
        </form>
        <aside className="panel profile-summary">
          <div className="avatar">{(form.name || 'U').slice(0, 1).toUpperCase()}</div>
          <h2>{form.name}</h2>
          <p>{t(form.level)} · {t(form.goal)}</p>
          <div><span>{t('Daily calories')}</span><strong>{targets.kcal.toLocaleString()} kcal</strong></div>
          <div><span>{t('Protein')}</span><strong>{targets.protein} g</strong></div>
          <div><span>{t('Maintenance')}</span><strong>{targets.tdee.toLocaleString()} kcal</strong></div>
          <div><span>BMI</span><strong>{Number.isFinite(bmi) ? bmi.toFixed(1) : '—'}</strong></div>
          <p className="form-note">{t('BMI and calorie targets are estimates, not medical advice.')}</p>
        </aside>
      </div>

      {session&&sessionStorage.getItem('oki-challenge-invite')&&<Link className="primary-button" to="/challenges">{lang==='zh'?'继续加入好友挑战':'Continue to friend challenge'}</Link>}
      <PwaInstallLink />
      <WatchSettings />
      <div className="settings-grid">
        <div className="panel">
          <SectionTitle title={t('Account & sync')} subtitle={session ? session.email : t('Optional — back up and use on several devices')} />
          {session ? (
            <div className="account-box">
              {account?.mail && !account.verified && (
                <div className="verify-box">
                  <MailWarning size={18} />
                  <div><strong>{t('Email not verified')}</strong><small>{resent ? t('Sent. Check your inbox and spam folder.') : t('Verify to unlock the AI coach and password recovery.')}</small></div>
                  {!resent && <button className="secondary-button small" onClick={() => void resend()}>{t('Resend')}</button>}
                </div>
              )}
              {account?.verified && account.mail && <p className="sync-line synced"><MailCheck size={15} /> {t('Email verified')}</p>}
              <p className={`sync-line ${syncStatus}`}>{syncStatus === 'synced' ? t('All changes backed up.') : syncStatus === 'syncing' ? t('Syncing…') : syncStatus === 'offline' ? t('Offline. Changes are saved here and will sync later.') : syncStatus === 'error' ? t('Sync paused: {e}', { e: t(syncError ?? 'unknown error') }) : ''}</p>
              <div className="data-actions">
                <button className="secondary-button" onClick={() => void syncNow()}><RefreshCw size={16} />{t('Sync now')}</button>
                <button className="secondary-button" onClick={() => void signOut()}><LogOut size={16} />{t('Sign out')}</button>
                {account?.admin && <Link className="secondary-button" to="/admin"><BarChart3 size={16} />{t('Admin')}</Link>}
                <button className="secondary-button danger" onClick={() => setDeleting(true)}><Trash2 size={16} />{t('Delete account')}</button>
              </div>
            </div>
          ) : <AuthForm />}
        </div>

        <div className="panel">
          <SectionTitle title={t('Subscription')} subtitle={isPro ? 'okifit Pro' : t('Free plan')} />
          {isPro ? <>
            <p className="sub-line"><Sparkles size={16} />{plan?.status === 'family' ? t('Shared with you by {email} on a family plan.', { email: plan.familyOwner ?? '' }) : plan?.status === 'comp' ? t('Complimentary access.') : plan?.status === 'trialing' && plan.cancelAtPeriodEnd ? t('Trial ends on {date}. You will not be charged.', { date: fmtDate(plan.renews) }) : plan?.status === 'trialing' ? t('Free trial — first charge on {date}.', { date: fmtDate(plan.renews) }) : plan?.cancelAtPeriodEnd ? t('Ends on {date}. You can resume any time before then.', { date: fmtDate(plan?.renews) }) : t('Renews on {date}.', { date: fmtDate(plan?.renews) })}</p>
            {plan?.status === 'native' && <Link className="secondary-button" to="/pro">{t('Manage subscription')}</Link>}
            {!isNativeApp() && plan?.canManage && <button className="secondary-button" onClick={() => void manage()}>{t('Manage subscription')}</button>}
            {plan?.family && <div className="family-box">
              <strong>{t('Family plan · {n} of {max} spots used', { n: plan.family.members.length, max: plan.family.max })}</strong>
              <ul>{plan.family.members.map((m) => <li key={m}><span>{m}</span><button className="icon-button" aria-label={t('Remove {email}', { email: m })} onClick={() => void removeMember(m)}><X size={14} /></button></li>)}</ul>
              {plan.family.members.length < plan.family.max && <form className="family-add" onSubmit={(e) => void addMember(e)}>
                <input type="email" required placeholder={t('Their email address')} value={familyEmail} onChange={(e) => setFamilyEmail(e.target.value)} />
                <button className="secondary-button small" disabled={familyBusy}><UserPlus size={15} />{t('Add')}</button>
              </form>}
            </div>}
          </> : <>
            <p className="muted">{plan?.aiLimit !== undefined ? t('{n} of {limit} free AI uses left this week.', { n: Math.max(0, plan.aiLimit - (plan.aiUsed ?? 0)), limit: plan.aiLimit }) : t('Free forever: logging, plans, barcode scanning and sync.')}</p>
            <Link className="primary-button" to="/pro"><Sparkles size={16} />{!isNativeApp() && billing?.enabled && plan?.trialAvailable !== false ? t('Try Pro free for {n} days', { n: billing.trialDays }) : t('See Pro plans')}</Link>
            {plan?.status === 'past_due' && <p className="form-note warn">{t('Your last payment failed. Update your card to keep Pro.')}</p>}
            {plan?.status === 'native' && <Link className="secondary-button" to="/pro">{t('Manage subscription')}</Link>}
            {!isNativeApp() && plan?.canManage && <button className="link-button" onClick={() => void manage()}>{t('Billing history')}</button>}
          </>}
        </div>

        <div className="panel">
          <SectionTitle title={t('Preferences')} />
          <div className="field pref-lang"><span>{t('Appearance')}</span><Segmented label={t('Appearance')} value={state.preferences.theme ?? 'auto'} onChange={(v: Theme) => setPref('theme', v)} options={[{ value: 'auto', label: t('Auto') }, { value: 'light', label: t('Light') }, { value: 'dark', label: t('Dark') }]} /></div>
          <div className="field pref-lang"><span>{t('Language')}</span><Segmented label={t('Language')} value={state.preferences.language} onChange={setLanguage} options={[{ value: 'auto', label: t('Auto') }, { value: 'zh', label: '中文' }, { value: 'en', label: 'English' }, { value: 'es', label: 'Español' }]} /></div>
          <Toggle label={t('Reduce motion')} checked={state.preferences.reducedMotion} onChange={(v) => setPref('reducedMotion', v)} />
          <Toggle label={t('Sound when rest ends')} checked={state.preferences.soundEnabled} onChange={(v) => setPref('soundEnabled', v)} />
          {isNativeApp() && <>
            <Toggle label={t('Workout reminders')} hint={t('On your planned training days')} checked={state.preferences.remindersEnabled} onChange={(v) => void toggleReminders(v)} />
            {state.preferences.remindersEnabled && <label className="inline-field">{t('Reminder time')}<input type="time" value={state.preferences.reminderTime} onChange={(e) => { setPref('reminderTime', e.target.value); void scheduleReminders(true, state.workouts.map((w) => ({ ...w, title: tc(w.title) })), e.target.value, (lang === 'zh' ? 'zh' : 'en')) }} /></label>}
          </>}
          <label className="inline-field">{t('Daily water goal (L)')}<input type="number" min={0.5} max={6} step={0.25} value={state.preferences.waterTargetMl / 1000} onChange={(e) => setPref('waterTargetMl', Math.round(Number(e.target.value) * 1000))} /></label>
        </div>

        <div className="panel">
          <SectionTitle title={t('Health data')} subtitle={t('Apple Health / Health Connect')} />
          {healthOk ? <>
            <Toggle label={t('Import weight and steps')} hint={t('Reads the last 30 days when the app opens')} checked={state.preferences.healthSync} onChange={(v) => void toggleHealth(v)} />
            {state.preferences.healthSync && <Toggle label={t('Save workouts to the health app')} hint={t('Adds each finished workout with its type, duration and calories')} checked={state.preferences.healthWriteWorkouts !== false} onChange={(v) => void toggleHealthWrite(v)} />}
            <p className="form-note"><HeartPulse size={14} /> {shouldWriteWorkouts(state.preferences) ? t('okifit reads weight, steps, sleep and heart data, and saves only the workouts you finish.') : t('okifit only reads data. Nothing is written to your health app.')}</p>
          </> : <p className="form-note"><HeartPulse size={14} /> {isNativeApp() ? t('Health data is not available on this device.') : (lang === 'zh' ? '网页版不能直接读取手机健康数据。请在 iPhone 或 Android 原生 App 授权同步，或在网页版手动记录。已同步的体重记录可通过同一账户查看。' : 'The web app cannot directly read phone health data. Authorize sync in the native iPhone or Android app, or log manually on the web. Synced weight records are available through the same account.')}</p>}
        </div>

        <div className="panel">
          <SectionTitle title={t('Your data')} subtitle={t('Portable and under your control')} />
          <div className="data-actions">
            <button className="secondary-button" onClick={exportData}><Download size={16} />{t('Export backup')}</button>
            <button className="secondary-button" onClick={() => fileRef.current?.click()}><Upload size={16} />{t('Import backup')}</button>
            <input ref={fileRef} hidden type="file" accept="application/json,.json" onChange={(e) => void importData(e.target.files?.[0])} />
            <button className="secondary-button danger" onClick={reset}><RotateCcw size={16} />{t('Reset app')}</button>
          </div>
          <div className="data-actions csv">
            <span><FileSpreadsheet size={15} />{t('Spreadsheet (CSV):')}</span>
            <button className="link-button" onClick={() => exportCsv('food')}>{t('Food log')}</button>
            <button className="link-button" onClick={() => exportCsv('workouts')}>{t('Workouts')}</button>
            <button className="link-button" onClick={() => exportCsv('weight')}>{t('Weight')}</button>
          </div>
          <Toggle
            label={lang === 'zh' ? '可选诊断' : 'Optional diagnostics'}
            hint={lang === 'zh' ? '仅此设备。向 OkiFit 发送功能使用计数和错误类型，可随时关闭。' : 'Share feature counts and error types with OkiFit on this device. Turn off anytime.'}
            checked={diagnostics}
            onChange={(enabled) => {
              try {
                setDiagnostics(enabled)
                setEnabled(enabled)
              } catch {
                notify(lang === 'zh' ? '无法保存诊断设置' : 'Unable to save diagnostic settings')
              }
            }}
          />
          <p className="form-note privacy-promise"><EyeOff size={14} /> {lang === 'zh' ? '无广告。你可以随时导出数据或删除账号。' : 'No ads. Export your data or delete your account at any time.'}</p>
          <p className="legal-links"><a href="/terms.html" target="_blank" rel="noreferrer">{t('Terms')}</a> · <a href="/privacypolicy.html" target="_blank" rel="noreferrer">{t('Privacy')}</a> · okifit v{VERSION}</p>
          {!session && <p className="form-note"><CloudUpload size={14} /> {t('Without an account, data lives only in this browser or app. Export backups regularly.')}</p>}
        </div>
      </div>

      {deleting && <Modal title={t('Delete account')} onClose={() => setDeleting(false)}>
        <p>{t('Apple and Google subscriptions must be cancelled in your store account before deleting your account.')}</p>
        <p>{t('This deletes your account and live cloud fitness data. Disconnected payment records and time-limited backups may remain. Local data and exported files are not automatically erased; export or clear them yourself.')}</p>
        <label className="form"><span>{t('Confirm with your password')}<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></span></label>
        {deleteError && <p className="form-note warn" role="alert">{deleteError}</p>}
        <div className="modal-actions"><button className="secondary-button" onClick={() => setDeleting(false)}>{t('Cancel')}</button><button className="primary-button danger-fill" disabled={!password} onClick={() => void doDelete()}>{t('Delete permanently')}</button></div>
      </Modal>}
    </section>
  )
}
