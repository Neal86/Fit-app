import { useEffect, useMemo, useState } from 'react'
import { Library, Repeat2, Search } from 'lucide-react'
import { useI18n } from '../../i18n'
import { ZH_EXDB } from '../../i18n/zh-exdb'
import { ES_EXDB } from '../../i18n/es'
import { useStore } from '../../storeContext'
import { EXERCISES } from '../../lib/training'
import { loadExerciseDb, searchExerciseDb, type DbExercise } from '../../lib/exerciseDb'
import { cachedDbI18n, loadExerciseDbI18n, useDbI18nVersion } from '../../lib/exerciseDbI18n'
import { Modal } from '../ui'
import type { Exercise, Workout } from '../../types'

const RANK: Record<'Beginner' | 'Intermediate' | 'Advanced', number> = { Beginner: 0, Intermediate: 1, Advanced: 2 }

type LibraryState = { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; db: Map<string, DbExercise> }

export function SwapExerciseDialog({
  workout,
  exercise,
  onClose,
  onApply,
}: {
  workout: Workout
  exercise: Exercise
  onClose: () => void
  onApply: (replacement: Exercise) => void
}) {
  const { state } = useStore()
  const { t, tc, exName, lang } = useI18n()
  const profile = state.profile
  const existing = new Set(workout.exercises.map((e) => e.id))
  const current = EXERCISES.find((e) => e.id === exercise.id)
  const candidates = EXERCISES
    .filter((e) => e.id !== exercise.id && !existing.has(e.id) && e.equipment.includes(profile.equipment) && RANK[e.minLevel] <= RANK[profile.level])
    .map((e) => ({
      lib: e,
      score: (current && e.pattern === current.pattern ? 2 : 0) + (e.category === exercise.category ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.lib)

  const [query, setQuery] = useState('')
  const [library, setLibrary] = useState<LibraryState>({ status: 'idle' })
  const searching = query.trim().length >= 2 || /[\u4e00-\u9fff]/.test(query)

  useEffect(() => {
    if (!searching || library.status !== 'idle') return
    setLibrary({ status: 'loading' })
    void loadExerciseDbI18n(lang)
    loadExerciseDb()
      .then((db) => setLibrary({ status: 'ready', db }))
      .catch(() => setLibrary({ status: 'error' }))
  }, [searching, library.status, lang])
  const dbI18n = useDbI18nVersion()

  const results = useMemo(() => {
    if (!searching || library.status !== 'ready') return []
    const exclude = new Set([exercise.id, ...existing])
    const alias = lang === 'zh' ? (id: string) => ZH_EXDB[id.slice(4)] ?? cachedDbI18n('zh', id)?.name : lang === 'es' ? (id: string) => ES_EXDB[id.slice(4)] ?? cachedDbI18n('es', id)?.name : undefined
    return searchExerciseDb(library.db, query, { equipment: profile.equipment, level: profile.level, exclude, category: exercise.category, alias })
    // existing is derived from workout; recompute when it changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, library, query, profile.equipment, profile.level, exercise.id, exercise.category, workout, lang, dbI18n])

  const builtInMatches = searching
    ? candidates.filter((lib) => exName(lib.id, lib.name).toLowerCase().includes(query.trim().toLowerCase()) || lib.name.toLowerCase().includes(query.trim().toLowerCase()))
    : candidates

  const pick = (lib: typeof EXERCISES[number]) => {
    onApply({
      id: lib.id,
      name: lib.name,
      sets: exercise.sets,
      reps: exercise.reps,
      restSeconds: exercise.restSeconds,
      category: lib.category,
      weighted: lib.weighted,
      notes: lib.notes,
    })
  }

  const pickLibrary = (lib: DbExercise) => {
    onApply({
      id: lib.id,
      name: lib.name,
      sets: exercise.sets,
      reps: lib.kind === 'strength' ? exercise.reps : lib.kind === 'cardio' ? '30-60 sec' : '30 sec each side',
      restSeconds: exercise.restSeconds,
      category: lib.category,
      weighted: lib.weighted,
    })
  }

  return (
    <Modal title={t('Swap exercise')} onClose={onClose}>
      <p className="dt-swap-intro">{t('Replace {name} with:', { name: exName(exercise.id, exercise.name) })}</p>
      <label className="dt-swap-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Search 800+ exercises')}
          aria-label={t('Search the exercise library')}
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      {builtInMatches.length > 0 && (
        <>
          {searching && <p className="dt-swap-heading">{t('Recommended')}</p>}
          <ul className="dt-swap-list">
            {builtInMatches.map((lib) => (
              <li key={lib.id}>
                <button type="button" className="dt-swap-option" onClick={() => pick(lib)}>
                  <span className="dt-swap-option-icon" aria-hidden="true"><Repeat2 size={16} /></span>
                  <span>
                    <strong>{exName(lib.id, lib.name)}</strong>
                    <small>{tc(lib.category)} · {t('replaces this exercise')}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {!searching && candidates.length === 0 && (
        <p className="muted">{t('No alternatives available for your equipment and level yet.')}</p>
      )}

      {searching && (
        <div className="dt-swap-library" aria-live="polite">
          <p className="dt-swap-heading">{t('Exercise library')}</p>
          {library.status === 'loading' || library.status === 'idle' ? (
            <p className="muted">{t('Loading the exercise library…')}</p>
          ) : library.status === 'error' ? (
            <p className="muted">{t('The exercise library could not load. Check your connection and try again.')}</p>
          ) : results.length === 0 ? (
            <p className="muted">{t('No exercises match "{query}" for your equipment and level.', { query: query.trim() })}</p>
          ) : (
            <ul className="dt-swap-list">
              {results.map((lib) => (
                <li key={lib.id}>
                  <button type="button" className="dt-swap-option" onClick={() => pickLibrary(lib)}>
                    <img className="dt-swap-option-photo" src={`/exercise-db/img/${lib.id}-1.webp`} alt="" width={54} height={36} loading="lazy" decoding="async" />
                    <span>
                      <strong>{exName(lib.id, lib.name)}</strong>
                      <small>{tc(lib.category)} · {t(lib.level)} · {lib.gear}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="dt-swap-credit"><Library size={12} aria-hidden="true" /> {t('Library: free-exercise-db (public domain)')}</p>
        </div>
      )}
    </Modal>
  )
}
