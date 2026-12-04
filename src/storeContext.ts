import { createContext, useContext } from 'react'
import type { AppState } from './types'
import type { Session } from './lib/api'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error'

export type Store = {
  state: AppState
  /** Apply a change. The updater receives the latest state. */
  update: (fn: (s: AppState) => AppState, message?: string) => void
  replace: (next: AppState, message?: string) => void
  toast: string
  notify: (message: string) => void
  session?: Session
  signIn: (mode: 'login' | 'register', email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  deleteAccount: (password: string) => Promise<void>
  syncStatus: SyncStatus
  syncError?: string
  syncNow: () => Promise<void>
  ai: { enabled: boolean; vision: boolean }
}

export const StoreContext = createContext<Store | null>(null)

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
