import { useEffect, useState, useSyncExternalStore } from 'react'

/**
 * Chinese and Spanish names and steps for the extended exercise library (free-exercise-db).
 * One file per language in public/exercise-db/i18n/<lang>.json, fetched only when a non-English user has library
 * moves in a plan, opens one, or searches the library. Keys are full library ids (`fdb-...`).
 */
export type DbI18nLang = 'zh' | 'es'
export type DbI18nEntry = { name: string; steps: string[] }
export type DbI18n = Record<string, DbI18nEntry>

export const exerciseDbI18nUrl = (lang: DbI18nLang) => `/exercise-db/i18n/${lang}.json`

const caches: Partial<Record<DbI18nLang, DbI18n>> = {}
const pending: Partial<Record<DbI18nLang, Promise<DbI18n>>> = {}
const listeners = new Set<() => void>()
let version = 0

const isDbLang = (lang: string): lang is DbI18nLang => lang === 'zh' || lang === 'es'
const baseId = (id: string) => id.replace(/-\d+$/, '')

function notify() {
  version += 1
  listeners.forEach((l) => l())
}

/** Loads the translations for one language once; resolves undefined for English or when the file cannot be loaded. */
export function loadExerciseDbI18n(lang: string): Promise<DbI18n | undefined> {
  if (!isDbLang(lang)) return Promise.resolve(undefined)
  const done = caches[lang]
  if (done) return Promise.resolve(done)
  if (!pending[lang]) {
    pending[lang] = fetch(exerciseDbI18nUrl(lang))
      .then((res) => {
        if (!res.ok) throw new Error(`exercise library ${lang} ${res.status}`)
        return res.json() as Promise<DbI18n>
      })
      .then((data) => {
        caches[lang] = data
        notify()
        return data
      })
      .catch((err) => {
        delete pending[lang]
        throw err
      })
  }
  return pending[lang]!.catch(() => undefined)
}

/** The translated entry if that language is already loaded (sync). */
export function cachedDbI18n(lang: string, id: string): DbI18nEntry | undefined {
  return isDbLang(lang) ? caches[lang]?.[baseId(id)] : undefined
}

/** Changes whenever a language file finishes loading, so names computed from the cache re-render. */
export function useDbI18nVersion() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => version,
    () => version,
  )
}

/** Translated name and steps for an `fdb-` exercise; undefined for English, built-in moves, or while loading. */
export function useDbExerciseI18n(lang: string, id: string): DbI18nEntry | undefined {
  const isDb = id.startsWith('fdb-')
  const [entry, setEntry] = useState(() => (isDb ? cachedDbI18n(lang, id) : undefined))
  useEffect(() => {
    if (!isDb || !isDbLang(lang)) { setEntry(undefined); return }
    let alive = true
    const hit = cachedDbI18n(lang, id)
    if (hit) { setEntry(hit); return }
    void loadExerciseDbI18n(lang).then((data) => { if (alive) setEntry(data?.[baseId(id)]) })
    return () => { alive = false }
  }, [lang, id, isDb])
  return entry
}

/** For tests only. */
export function resetExerciseDbI18nCache() {
  delete caches.zh; delete caches.es; delete pending.zh; delete pending.es
  version = 0
}
