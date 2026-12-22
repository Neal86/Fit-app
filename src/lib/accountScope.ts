import { createInitialState } from '../data'
import type { AppState } from '../types'
import type { Pending } from './sync'
import { STORAGE_KEY, migrate } from './storage'
const OWNER = 'fitflow-state-owner-v1'
const GUEST = 'guest'
const LEGACY = 'legacy-unknown'
const ownerFor = (email: string, accountId?: string) => accountId ? 'account-id:' + accountId : 'account:' + email.trim().toLowerCase()
const keyFor = (owner: string) => 'fitflow-account-snapshot-v1:' + encodeURIComponent(owner)
export type LocalSnapshot = { state: AppState; pending: Pending; rev: number }
const emptyPending = (): Pending => ({ settings: 0, records: {} })
export function initializeOwner(storage: Storage, email: string | undefined, pristine: boolean, accountId?: string) {
  if (!storage.getItem(OWNER)) storage.setItem(OWNER, email ? (accountId && !pristine ? LEGACY : ownerFor(email, accountId)) : pristine ? GUEST : LEGACY)
}
export function ownsAccount(storage: Storage, email: string, accountId?: string) {
  return storage.getItem(OWNER) === ownerFor(email, accountId)
}
// A valid token proves the current account, not who created a legacy queue.
// Never silently convert a mailbox-only snapshot to an immutable account ID.
export function bindExistingSession(storage: Storage,email:string,accountId:string) {
  return ownsAccount(storage,email,accountId)
}
export function unboundEmailOwner(storage: Storage,email:string) { return ownsAccount(storage,email) }
export function legacyOwner(storage: Storage) { return storage.getItem(OWNER) === LEGACY }
export function activateAccount(storage: Storage, email: string, local: LocalSnapshot, allowLegacy = false, accountId?: string) {
  const target = ownerFor(email, accountId)
  const previous = storage.getItem(OWNER) || LEGACY
  if (previous === target) return { ...local, firstUpload: false }
  if (previous === LEGACY && !allowLegacy) throw new Error('Local data ownership is unclear. Export a backup before signing in; continue only to isolate the old local data.')
  // A new guest can opt into its first cloud account; an earlier account cannot.
  const adopt = previous === GUEST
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
export function detachDeletedAccount(storage: Storage, email: string, accountId?: string) {
  storage.removeItem(keyFor(ownerFor(email,accountId)))
  if (ownsAccount(storage, email, accountId)) storage.setItem(OWNER, 'deleted:' + email + ':' + Date.now())
}


// Export-only local recovery. Never include immutable-account snapshots and
// never migrate an unverified snapshot into a signed-in account automatically.
export function unboundBackupExports(storage: Storage): AppState[] {
  const result: AppState[]=[]
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i)
    if(!key || !(key.startsWith(keyFor('account:')) || key===keyFor(LEGACY)))continue
    try{
      const raw=storage.getItem(key)
      const state=raw && migrate((JSON.parse(raw) as LocalSnapshot).state)
      if(state)result.push(state)
    }catch { /* Leave the original snapshot untouched for manual recovery. */ }
  }
  return result
}
