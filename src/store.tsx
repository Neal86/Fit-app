import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import type { AppState } from './types'
import { api, ApiError, loadSession, saveSession, type Session } from './lib/api'
import { StoreContext, type Store, type SyncStatus } from './storeContext'
import { isPristine, loadState, mergeStates, saveState } from './lib/storage'

const VERSION_KEY = 'fitflow-sync-version'

export function StoreProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AppState>(loadState)
  const stateRef = useRef(state)
  const [toast, setToast] = useState('')
  const [session, setSession] = useState<Session | undefined>(loadSession)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(session ? 'syncing' : 'local')
  const [syncError, setSyncError] = useState<string>()
  const [ai, setAi] = useState({ enabled: false, vision: false })
  const pushTimer = useRef<number>(undefined)
  const syncing = useRef(false)
  const dirty = useRef(false)
  const changeCount = useRef(0)

  const syncRef = useRef<() => Promise<void>>(async () => undefined)
  const schedulePush = useCallback(() => {
    if (!loadSession()) return
    window.clearTimeout(pushTimer.current)
    pushTimer.current = window.setTimeout(() => void syncRef.current(), 1500)
  }, [])

  const commit = useCallback((next: AppState, message?: string, touch = true) => {
    const stamped = touch ? { ...next, updatedAt: Date.now() } : next
    stateRef.current = stamped
    setState(stamped)
    if (!saveState(stamped)) setToast('Storage is full — export a backup and clear old data.')
    else if (message) setToast(message)
    if (touch) { dirty.current = true; changeCount.current++; schedulePush() }
  }, [schedulePush])

  const update = useCallback((fn: (s: AppState) => AppState, message?: string) => commit(fn(stateRef.current), message), [commit])
  const replace = useCallback((next: AppState, message?: string) => commit(next, message), [commit])

  const getVersion = () => Number(localStorage.getItem(VERSION_KEY) || 0)
  const setVersion = (v: number) => { try { localStorage.setItem(VERSION_KEY, String(v)) } catch { /* ignore */ } }

  const sync = useCallback(async (active?: Session) => {
    const s = active ?? loadSession()
    if (!s || syncing.current) return
    syncing.current = true
    const startCount = changeCount.current
    setSyncStatus('syncing')
    try {
      const remote = await api.getState(s.token)
      let local = stateRef.current
      const base = getVersion()
      if (remote.state && remote.version !== base) {
        // Server has changes this device has not seen.
        const merged = isPristine(local) ? { ...remote.state, activeSession: local.activeSession } : mergeStates(local, remote.state)
        commit(merged, undefined, false)
        local = merged
        // Only push back if this device had unsynced changes of its own.
      }
      if (dirty.current || !remote.state) {
        try {
          const res = await api.putState(s.token, local, remote.version)
          setVersion(res.version)
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) { syncing.current = false; dirty.current = true; return void (await sync(s)) }
          throw err
        }
      } else setVersion(remote.version)
      // Keep the dirty flag if the user changed something while we were syncing.
      if (changeCount.current === startCount) dirty.current = false
      else schedulePush()
      setSyncStatus('synced')
      setSyncError(undefined)
    } catch (err) {
      const e = err as ApiError
      if (e.status === 401) { saveSession(undefined); setSession(undefined); setSyncStatus('local'); setToast('Signed out — please sign in again.') }
      else { setSyncStatus(e.status === 0 ? 'offline' : 'error'); setSyncError(e.message) }
    } finally {
      syncing.current = false
    }
  }, [commit, schedulePush])

  useEffect(() => { syncRef.current = () => sync() }, [sync])

  useEffect(() => { if (session) void sync(session) }, [session, sync])

  useEffect(() => {
    const onFocus = () => { if (document.visibilityState === 'visible') void sync() }
    const onOnline = () => void sync()
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('online', onOnline)
    return () => { document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('online', onOnline) }
  }, [sync])

  useEffect(() => { api.aiStatus().then(setAi).catch(() => setAi({ enabled: false, vision: false })) }, [])

  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(''), 2600); return () => clearTimeout(t) }, [toast])
  useEffect(() => { document.documentElement.dataset.motion = state.preferences.reducedMotion ? 'reduced' : 'full' }, [state.preferences.reducedMotion])

  const signIn = useCallback(async (mode: 'login' | 'register', email: string, password: string) => {
    const res = mode === 'login' ? await api.login(email, password) : await api.register(email, password)
    const s = { token: res.token, email: res.email }
    saveSession(s)
    setVersion(0)
    dirty.current = true
    setSession(s)
    setToast(mode === 'login' ? 'Signed in — syncing your data' : 'Account created — your data is backed up')
  }, [])

  const signOut = useCallback(async () => {
    const s = loadSession()
    if (s) await api.logout(s.token).catch(() => undefined)
    saveSession(undefined)
    setVersion(0)
    setSession(undefined)
    setSyncStatus('local')
    setToast('Signed out. Data stays on this device.')
  }, [])

  const deleteAccount = useCallback(async (password: string) => {
    const s = loadSession()
    if (!s) return
    await api.deleteAccount(s.token, password)
    saveSession(undefined)
    setVersion(0)
    setSession(undefined)
    setSyncStatus('local')
    setToast('Account and cloud data deleted')
  }, [])

  const value = useMemo<Store>(() => ({
    state, update, replace, toast, notify: setToast, session, signIn, signOut, deleteAccount,
    syncStatus, syncError, syncNow: () => sync(), ai,
  }), [state, update, replace, toast, session, signIn, signOut, deleteAccount, syncStatus, syncError, sync, ai])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
