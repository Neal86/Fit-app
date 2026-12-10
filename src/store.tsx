import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import type { AppState } from './types'
import { api, ApiError, loadSession, saveSession, type BillingConfig, type Session } from './lib/api'
import { UpgradeSheet } from './components/UpgradeSheet'
import { isPristine, loadState, saveState } from './lib/storage'
import { allRecordKeys, applyPull, buildPush, diffRecords, hasPending, loadPending, loadRev, savePending, saveRev, settingsChanged, type Pending } from './lib/sync'
import { initTelemetry, track } from './lib/telemetry'
import { StoreContext, type Store, type SyncStatus } from './storeContext'

export function StoreProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AppState>(loadState)
  const stateRef = useRef(state)
  const [toast, setToast] = useState('')
  const [toastAction, setToastAction] = useState<{ label: string; run: () => void }>()
  const notify = useCallback((message: string, action?: { label: string; run: () => void }) => { setToastAction(action); setToast(message) }, [])
  const [session, setSession] = useState<Session | undefined>(loadSession)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(session ? 'syncing' : 'local')
  const [syncError, setSyncError] = useState<string>()
  const [ai, setAi] = useState({ enabled: false, vision: false })
  const [account, setAccount] = useState<Store['account']>()
  const [billing, setBilling] = useState<BillingConfig>()
  const [upgradeReason, setUpgradeReason] = useState<string>()
  const pending = useRef<Pending>(loadPending())
  const counter = useRef(0)
  const pushTimer = useRef<number>(undefined)
  const syncing = useRef(false)
  const syncRef = useRef<() => Promise<void>>(async () => undefined)

  const schedulePush = useCallback(() => {
    if (!loadSession()) return
    window.clearTimeout(pushTimer.current)
    pushTimer.current = window.setTimeout(() => void syncRef.current(), 2000)
  }, [])

  /** Write state locally; record what changed so only that is uploaded. */
  const commit = useCallback((next: AppState, message?: string, fromSync = false) => {
    const prev = stateRef.current
    let stamped = next
    if (!fromSync) {
      stamped = { ...next, updatedAt: Date.now() }
      const keys = diffRecords(prev, stamped)
      const settings = settingsChanged(prev, stamped)
      if (settings) stamped = { ...stamped, settingsUpdatedAt: Date.now() }
      if (keys.length || settings) {
        const p = pending.current
        for (const k of keys) p.records[k] = ++counter.current
        if (settings) p.settings = ++counter.current
        savePending(p)
      }
    }
    stateRef.current = stamped
    setState(stamped)
    if (!saveState(stamped)) notify('Storage is full — export a backup and clear old data.')
    else if (message) notify(message)
    // No network chatter during a workout; the session's end triggers a sync.
    if (!fromSync && !stamped.activeSession) schedulePush()
  }, [schedulePush, notify])

  const update = useCallback((fn: (s: AppState) => AppState, message?: string) => commit(fn(stateRef.current), message), [commit])
  const replace = useCallback((next: AppState, message?: string) => commit(next, message), [commit])

  const sync = useCallback(async () => {
    const s = loadSession()
    if (!s || syncing.current) return
    if (stateRef.current.activeSession) return
    syncing.current = true
    setSyncStatus('syncing')
    try {
      // 1. Upload local changes.
      const p = pending.current
      if (hasPending(p)) {
        const snapshot: Pending = { settings: p.settings, records: { ...p.records } }
        await api.push(s.token, buildPush(stateRef.current, snapshot))
        for (const [k, v] of Object.entries(snapshot.records)) if (p.records[k] === v) delete p.records[k]
        if (p.settings === snapshot.settings) p.settings = 0
        savePending(p)
      }
      // 2. Download what other devices changed.
      const result = await api.pull(s.token, loadRev())
      if (result.records.length || result.settings) {
        const merged = applyPull(stateRef.current, result, pending.current)
        if (merged !== stateRef.current) commit(merged, undefined, true)
      }
      saveRev(result.rev)
      if (hasPending(pending.current)) schedulePush()
      setSyncStatus('synced')
      setSyncError(undefined)
    } catch (err) {
      const e = err as ApiError
      if (e.status === 401) { saveSession(undefined); setSession(undefined); setAccount(undefined); setSyncStatus('local'); notify('Signed out — please sign in again.') }
      else { setSyncStatus(e.status === 0 ? 'offline' : 'error'); setSyncError(e.message) }
    } finally {
      syncing.current = false
    }
  }, [commit, schedulePush, notify])

  useEffect(() => { syncRef.current = sync }, [sync])

  const refreshAccount = useCallback(async () => {
    const s = loadSession()
    if (!s) { setAccount(undefined); return }
    try { const me = await api.me(s.token); setAccount({ verified: me.verified, admin: me.admin, mail: me.mail, plan: me.plan }) } catch { /* offline: keep last */ }
  }, [])

  useEffect(() => { if (session) { void sync(); void refreshAccount() } }, [session, sync, refreshAccount])

  // Sync again when a workout ends (activeSession cleared).
  const hadSession = useRef(!!state.activeSession)
  useEffect(() => {
    if (hadSession.current && !state.activeSession) schedulePush()
    hadSession.current = !!state.activeSession
  }, [state.activeSession, schedulePush])

  useEffect(() => {
    const onFocus = () => { if (document.visibilityState === 'visible') void sync() }
    const onOnline = () => void sync()
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('online', onOnline)
    return () => { document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('online', onOnline) }
  }, [sync])

  useEffect(() => { api.aiStatus().then(setAi).catch(() => setAi({ enabled: false, vision: false })) }, [])
  useEffect(() => { api.billingConfig().then(setBilling).catch(() => undefined) }, [])

  // Theme: follow the preference, or the device when set to auto.
  const theme = state.preferences.theme ?? 'auto'
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1120' : '#f5f7fb')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => { initTelemetry(); track('app_open') }, [])

  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => { setToast(''); setToastAction(undefined) }, toastAction ? 6000 : 2600); return () => clearTimeout(t) }, [toast, toastAction])
  useEffect(() => { document.documentElement.dataset.motion = state.preferences.reducedMotion ? 'reduced' : 'full' }, [state.preferences.reducedMotion])

  /** First sign-in on a device: upload everything it already holds, then download the rest. */
  const startSession = useCallback((s: Session) => {
    saveSession(s)
    saveRev(0)
    const local = stateRef.current
    const p: Pending = { settings: 0, records: {} }
    if (!isPristine(local)) {
      for (const k of allRecordKeys(local)) p.records[k] = ++counter.current
      if (local.profile.onboardingComplete) p.settings = ++counter.current
    }
    pending.current = p
    savePending(p)
    setSession(s)
  }, [])

  const signIn = useCallback(async (mode: 'login' | 'register', email: string, password: string) => {
    const res = mode === 'login' ? await api.login(email, password) : await api.register(email, password, stateRef.current.preferences.language)
    startSession({ token: res.token, email: res.email })
    setAccount({ verified: res.verified, admin: res.admin, mail: !res.verified })
    void refreshAccount()
    notify(mode === 'login' ? 'Signed in — syncing your data' : 'Account created — your data is backed up')
  }, [startSession, refreshAccount, notify])

  const adoptSession = useCallback((s: Session) => startSession(s), [startSession])

  const endSession = useCallback(() => {
    saveSession(undefined)
    saveRev(0)
    pending.current = { settings: 0, records: {} }
    savePending(pending.current)
    setSession(undefined)
    setAccount(undefined)
    setSyncStatus('local')
  }, [])

  const signOut = useCallback(async () => {
    void import('./lib/purchases').then(m => m.storeLogout()).catch(() => undefined)
    const s = loadSession()
    if (s) await api.logout(s.token).catch(() => undefined)
    endSession()
    notify('Signed out. Data stays on this device.')
  }, [endSession, notify])

  const deleteAccount = useCallback(async (password: string) => {
    const s = loadSession()
    if (!s) return
    await api.deleteAccount(s.token, password)
    endSession()
    notify('Account and cloud data deleted')
  }, [endSession, notify])

  const showUpgrade = useCallback((reason?: string) => setUpgradeReason(reason ?? ''), [])
  const isPro = !!session && !!account?.plan?.pro

  const value = useMemo<Store>(() => ({
    state, update, replace, toast, toastAction, notify, session, signIn, signOut, deleteAccount,
    syncStatus, syncError, syncNow: () => sync(), ai, account, refreshAccount, adoptSession, isPro, billing, showUpgrade,
  }), [state, update, replace, toast, toastAction, notify, session, signIn, signOut, deleteAccount, syncStatus, syncError, sync, ai, account, refreshAccount, adoptSession, isPro, billing, showUpgrade])

  return <StoreContext.Provider value={value}>{children}{upgradeReason !== undefined && <UpgradeSheet reason={upgradeReason} onClose={() => setUpgradeReason(undefined)} />}</StoreContext.Provider>
}

