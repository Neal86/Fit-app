import { createInitialState } from '../data'
import type { AppState } from '../types'
import type { Pending } from './sync'
import { STORAGE_KEY, migrate } from './storage'
const OWNER = 'fitflow-state-owner-v1'
const GUEST = 'guest'
const LEGACY = 'legacy-unknown'
const ownerFor = (email: string) => 'account:' + email.trim().toLowerCase()
const keyFor = (owner: string) => 'fitflow-account-snapshot-v1:' + encodeURIComponent(owner)
export type LocalSnapshot = { state: AppState; pending: Pending; rev: number }
const emptyPending = (): Pending => ({ settings: 0, records: {} })
export function initializeOwner(storage: Storage, email: string | undefined, pristine: boolean) {
  if (!storage.getItem(OWNER)) storage.setItem(OWNER, email ? ownerFor(email) : pristine ? GUEST : LEGACY)
}
export function ownsAccount(storage: Storage, email: string) {
  return storage.getItem(OWNER) === ownerFor(email)
}
export function legacyOwner(storage: Storage) { return storage.getItem(OWNER) === LEGACY }
export function activateAccount(storage: Storage, email: string, local: LocalSnapshot, allowLegacy = false) {
  const target = ownerFor(email)
  const previous = storage.getItem(OWNER) || LEGACY
  if (previous === target) return { ...local, firstUpload: false }
  if (previous === LEGACY && !allowLegacy) throw new Error('Local data ownership is unclear. Export your backup or confirm that it belongs to you before signing in.')
  // A new guest can opt into its first cloud account; an earlier account cannot.
  const adopt = previous === GUEST || previous === LEGACY
  let next: LocalSnapshot = { state: createInitialState(), pending: emptyPending(), rev: 0 }
  if (adopt) next = { state: local.state, pending: emptyPending(), rev: 0 }
  else {
    if (!previous.startsWith('deleted:')) storage.setItem(keyFor(previous), JSON.stringify(local))
    const raw = storage.getItem(keyFor(target))
    if (raw) {
      const saved = JSON.parse(raw) as LocalSnapshot
      const state = migrate(saved.state)
      if (!state) throw new Error('The saved account backup could not be read. No account was switched.')
      next = { state, pending: saved.pending, rev: saved.rev }
    }
  }
  // Mark the new owner only after persisting that account's state.
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(next.state))
    storage.setItem(OWNER, target)
  } catch (err) {
    storage.setItem(STORAGE_KEY, JSON.stringify(local.state))
    storage.setItem(OWNER, previous)
    throw err
  }
  return { ...next, firstUpload: adopt }
}
export function detachDeletedAccount(storage: Storage, email: string) {
  storage.removeItem(keyFor(ownerFor(email)))
  if (ownsAccount(storage, email)) storage.setItem(OWNER, 'deleted:' + email + ':' + Date.now())
}
