import { Repeat2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { useStore } from '../../storeContext'
import { EXERCISES } from '../../lib/training'
import { Modal } from '../ui'
import type { Exercise, Workout } from '../../types'

const RANK: Record<'Beginner' | 'Intermediate' | 'Advanced', number> = { Beginner: 0, Intermediate: 1, Advanced: 2 }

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
  const { t, tc, exName } = useI18n()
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

  return (
    <Modal title={t('Swap exercise')} onClose={onClose}>
      <p className="dt-swap-intro">{t('Replace {name} with:', { name: exName(exercise.id, exercise.name) })}</p>
      {candidates.length === 0 ? (
        <p className="muted">{t('No alternatives available for your equipment and level yet.')}</p>
      ) : (
        <ul className="dt-swap-list">
          {candidates.map((lib) => (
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
      )}
    </Modal>
  )
}
