import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import type { AppState } from './types'
import { activateAccount, bindExistingSession, detachDeletedAccount, initializeOwner, legacyOwner, ownsAccount, unboundEmailOwner } from './lib/accountScope'
import { api, ApiError, loadSession, saveSession, type BillingConfig, type Session } from './lib/api'
import { UpgradeSheet } from './components/UpgradeSheet'
import { isPristine, loadState, saveState } from './lib/storage'
import { allRecordKeys, applyPull, buildPush, diffRecords, hasPending, loadPending, loadRev, maxPendingCounter, pullConflicts, savePending, saveRev, settingsChanged, type Pending } from './lib/sync'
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
  const counter = useRef(maxPendingCounter(pending.current))
  const pushTimer = useRef<number>(undefined)
  const syncing = useRef<string | undefined>(undefined)
  const syncRef = useRef<() => Promise<void>>(async () => undefined)

  useEffect(() => { initializeOwner(localStorage, loadSession()?.email, isPristine(stateRef.current), loadSession()?.accountId) }, [])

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

  const sync = useCallback(async (resolveConflict = false) => {
    const saved = loadSession()
    if (!saved || syncing.current === saved.token || stateRef.current.activeSession) return
    let s = saved
    const stillCurrent = () => loadSession()?.token === s.token && ownsAccount(localStorage, s.email, s.accountId)
    syncing.current = s.token
    setSyncStatus('syncing')
    try {
      if(!s.accountId){
        // A token validates the target account, not the authorship of a mailbox-only queue.
        const me=await api.me(s.token)
        if(loadSession()?.token!==s.token)return
        if(!me.id || me.email.toLowerCase()!==s.email.toLowerCase() || !bindExistingSession(localStorage,s.email,me.id))throw new ApiError(409,'Local data belongs to an unverified account. Export it before signing in again.',{code:'account_binding_required'})
        s={...s,accountId:me.id};saveSession(s);setSession(s)
      }
      if(!ownsAccount(localStorage,s.email,s.accountId))throw new ApiError(409,'Local data belongs to another account. Export it before switching.',{code:'account_binding_required'})
      // 1. Upload local changes.
      const p = pending.current
      let sent: ReturnType<typeof buildPush> | undefined
      if (hasPending(p)) {
        const snapshot: Pending = { settings: p.settings, records: { ...p.records } }
        sent = buildPush(stateRef.current, snapshot, loadRev(), s.accountId)
        await api.push(s.token, sent)
        if (!stillCurrent()) return
        for (const [k, v] of Object.entries(snapshot.records)) if (p.records[k] === v) delete p.records[k]
        if (p.settings === snapshot.settings) p.settings = 0
        savePending(p)
      }
      // 2. Download what other devices changed.
      const result = await api.pull(s.token, loadRev())
      if (!stillCurrent()) return
      if (pullConflicts(result, pending.current, sent)) {
        setSyncStatus('error'); setSyncError('Another device changed data while you were editing. Sync again to review your pending edits.'); return
      }
      if (result.records.length || result.settings) {
        const merged = applyPull(stateRef.current, result, pending.current)
        if (merged !== stateRef.current) commit(merged, undefined, true)
      }
      saveRev(result.rev)
      if (hasPending(pending.current)) schedulePush()
      setSyncStatus('synced')
      setSyncError(undefined)
    } catch (err) {
      if (loadSession()?.token !== s.token) return
      const e = err as ApiError
      if(e.code==='account_binding_required'||e.code==='sync_upgrade_required'){
        setSyncStatus('error')
        setSyncError(stateRef.current.preferences.language==='zh'
          ? '无法确认旧离线数据属于当前账号，已停止上传。请在个人资料导出备份，更新应用后退出并重新登录；旧数据将隔离，仅在确认本人所有后手动导入。'
          : 'Old offline data has no verified account ID. Upload stopped. Export a backup in Profile, update the app, sign out and sign in again. Old data stays isolated; import manually only if it belongs to you.')
        return
      }
      if (e.status === 409 && resolveConflict && s.accountId && stillCurrent()) {
        // Only an explicit sync action may choose to retain local edits over a
        // changed cloud record; automatic sync leaves all edits pending.
        if (window.confirm(stateRef.current.preferences.language === 'zh' ? '其他设备已修改记录或设置。是否保留本机待同步修改？取消将保留未同步修改，可先导出备份。' : 'Another device changed records or settings. Keep this device’s pending edits? Cancel to keep them unsynced and export a backup first.')) {
          try {
            const remote = await api.pull(s.token, 0)
            if (!stillCurrent()) return
            const merged = applyPull(stateRef.current, remote, pending.current)
            if (merged !== stateRef.current) commit(merged, undefined, true)
            saveRev(remote.rev)
            schedulePush()
            setSyncStatus('syncing')
            return
          } catch (conflictError) {
            if (!stillCurrent()) return
            setSyncStatus('error'); setSyncError((conflictError as Error).message); return
          }
        }
      }
      if (e.status === 401) { saveSession(undefined); setSession(undefined); setAccount(undefined); setSyncStatus('local'); notify('Signed out — please sign in again.') }
      else { setSyncStatus(e.status === 0 ? 'offline' : 'error'); setSyncError(e.message) }
    } finally {
      if (syncing.current === s.token) syncing.current = undefined
    }
  }, [commit, schedulePush, notify])

  useEffect(() => { syncRef.current = sync }, [sync])

  const refreshAccount = useCallback(async () => {
    const s = loadSession()
    if (!s) { setAccount(undefined); return }
    try { const me = await api.me(s.token); if (loadSession()?.token !== s.token) return; setAccount({ verified: me.verified, admin: me.admin, mail: me.mail, plan: me.plan }) } catch { /* offline: keep last */ }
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

  /** First guest sign-in can adopt guest data. A different signed-in account
   * gets its own local snapshot, never the earlier account's pending records. */
  const startSession = useCallback(async (s: Session) => {
    if(!s.accountId){const me=await api.me(s.token);if(!me.id||me.email.toLowerCase()!==s.email.toLowerCase())throw new Error('Account identity unavailable.');s={...s,accountId:me.id}}
    const previous=loadSession()
    initializeOwner(localStorage, previous?.email, isPristine(stateRef.current),previous?.accountId)
    if(unboundEmailOwner(localStorage,s.email) && !isPristine(stateRef.current) && !window.confirm(stateRef.current.preferences.language==='zh'?'旧设备数据仅按邮箱保存，无法确认属于本账号。建议先取消并导出备份。继续会隔离旧数据，不会自动上传。':'Old device data is linked only to an email, not this account ID. Cancel and export a backup first. Continue to isolate old data without uploading it.'))throw new Error('Export your local backup before switching accounts.')
    const isLegacy = legacyOwner(localStorage)
    const allowLegacy = isLegacy && window.confirm(stateRef.current.preferences.language === 'zh' ? '本机旧数据所属账号未知。请先取消并导出备份；继续只会隔离旧数据，不会自动上传。' : 'This device has older local data with unknown account ownership. Cancel and export a backup first. Continue only to isolate the old data without uploading it.')
    const next = activateAccount(localStorage, s.email, { state: stateRef.current, pending: pending.current, rev: loadRev() }, allowLegacy, s.accountId)
    const p = next.pending
    counter.current = maxPendingCounter(p)
    if (next.firstUpload && !isPristine(next.state)) {
      for (const k of allRecordKeys(next.state)) p.records[k] = ++counter.current
      if (next.state.profile.onboardingComplete) p.settings = ++counter.current
    }
    window.clearTimeout(pushTimer.current)
    pending.current = p
    commit(next.state, undefined, true)
    saveRev(next.rev)
    savePending(p)
    setAccount(undefined)
    saveSession(s)
    setSession(s)
  }, [commit])

  const signIn = useCallback(async (mode: 'login' | 'register', email: string, password: string) => {
    const res = mode === 'login' ? await api.login(email, password) : await api.register(email, password, stateRef.current.preferences.language)
    try { await startSession({ token: res.token, email: res.email, accountId: res.id }) } catch (err) { await api.logout(res.token).catch(() => undefined); throw err }
    setAccount({ verified: res.verified, admin: res.admin, mail: !res.verified })
    void refreshAccount()
    notify(mode === 'login' ? 'Signed in — syncing your data' : 'Account created — your data is backed up')
  }, [startSession, refreshAccount, notify])

  const adoptSession = useCallback((s: Session) => startSession(s), [startSession])

  const endSession = useCallback(() => {
    saveSession(undefined)
    window.clearTimeout(pushTimer.current)
    // Keep the departing account's local data and unsent changes scoped to it.
    setSession(undefined)
    setAccount(undefined)
    setSyncStatus('local')
  }, [])

  const signOut = useCallback(async () => {
    void import('./lib/purchases').then(m => m.storeLogout()).catch(() => undefined)
    const s = loadSession()
    if (s) await api.logout(s.token).catch(() => undefined)
    if (loadSession()?.token !== s?.token) return
    endSession()
    notify('Signed out. Data stays on this device.')
  }, [endSession, notify])

  const deleteAccount = useCallback(async (password: string) => {
    const s = loadSession()
    if (!s) return
    await api.deleteAccount(s.token, password)
    if (loadSession()?.token !== s.token) return
    void import('./lib/purchases').then(m => m.storeLogout()).catch(() => undefined)
    detachDeletedAccount(localStorage, s.email, s.accountId)
    pending.current = { settings: 0, records: {} }
    savePending(pending.current)
    saveRev(0)
    endSession()
    notify('Account and cloud data deleted')
  }, [endSession, notify])

  const showUpgrade = useCallback((reason?: string) => setUpgradeReason(reason ?? ''), [])
  const isPro = !!session && !!account?.plan?.pro

  const value = useMemo<Store>(() => ({
    state, update, replace, toast, toastAction, notify, session, signIn, signOut, deleteAccount,
    syncStatus, syncError, syncNow: () => sync(true), ai, account, refreshAccount, adoptSession, isPro, billing, showUpgrade,
  }), [state, update, replace, toast, toastAction, notify, session, signIn, signOut, deleteAccount, syncStatus, syncError, sync, ai, account, refreshAccount, adoptSession, isPro, billing, showUpgrade])

  return <StoreContext.Provider value={value}>{children}{upgradeReason !== undefined && <UpgradeSheet reason={upgradeReason} onClose={() => setUpgradeReason(undefined)} />}</StoreContext.Provider>
}

