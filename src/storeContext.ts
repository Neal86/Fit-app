import { createContext, useContext } from 'react'
import type { AppState } from './types'
import type { BillingConfig, Plan, Session } from './lib/api'

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error'

export type Store = {
  state: AppState
  /** Apply a change. The updater receives the latest state. */
  update: (fn: (s: AppState) => AppState, message?: string) => void
  replace: (next: AppState, message?: string) => void
  toast: string
  /** Action offered on the current toast (e.g. Undo). */
  toastAction?: { label: string; run: () => void }
  notify: (message: string, action?: { label: string; run: () => void }) => void
  session?: Session
  signIn: (mode: 'login' | 'register', email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  deleteAccount: (password: string) => Promise<void>
  syncStatus: SyncStatus
  syncError?: string
  syncNow: () => Promise<void>
  ai: { enabled: boolean; vision: boolean }
  /** Account flags from the server (verification, admin, whether email is configured). */
  account?: { verified: boolean; admin: boolean; mail: boolean; plan?: Plan }
  /** Pro entitlement (false when signed out). */
  isPro: boolean
  billing?: BillingConfig
  /** Open the upgrade prompt, e.g. after the free AI allowance runs out. */
  showUpgrade: (reason?: string) => void
  refreshAccount: () => Promise<void>
  /** Sign in with a session obtained elsewhere (e.g. after a password reset). */
  adoptSession: (session: Session) => Promise<void>
}

export const StoreContext = createContext<Store | null>(null)

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
