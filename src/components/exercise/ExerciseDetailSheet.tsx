import { useEffect, useId, useRef } from 'react'
import { AlertTriangle, ExternalLink, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { EXERCISE_INFO, demoUrl } from '../../lib/exerciseInfo'
import { ES_EXGUIDE } from '../../i18n/es'
import { dbMuscles, useDbExercise } from '../../lib/exerciseDb'
import { useDbExerciseI18n } from '../../lib/exerciseDbI18n'
import { muscleLabels, musclesFor } from '../../lib/muscles'
import type { Exercise } from '../../types'
import { CompactMuscleMap } from '../MuscleMap'
import { ExerciseDemo } from './ExerciseDemo'
import { COMMON_MISTAKES, SECONDARY_MUSCLES } from './demoData'
import { exerciseVisual } from './exerciseVisual'
import './exercise-visual.css'

const FALLBACK_CUES = [
  'Move with control through a full range of motion.',
  'Brace your core and breathe out as you work.',
  'Stop if you feel sharp pain.',
]

/** Lightweight bottom sheet (centered dialog on desktop) with thumbnail, target muscles and form cues. */
export function ExerciseDetailSheet({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const { t, tc, exName, lang } = useI18n()
  const zh = lang === 'zh'
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () => [...dialog.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')].filter((el) => el.tabIndex >= 0 && !el.matches(':disabled, [aria-hidden="true"]') && el.getClientRects().length > 0)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusable()
      const first = items[0]
      const last = items[items.length - 1]
      if (!first) {
        e.preventDefault()
        dialog.focus()
        return
      }
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  const base = exercise.id.replace(/-\d+$/, '')
  const info = EXERCISE_INFO[base]
  const esGuide = lang === 'es' ? ES_EXGUIDE[base] : undefined
  const libRecord = useDbExercise(exercise.id)
  const libI18n = useDbExerciseI18n(lang, exercise.id)
  const name = exName(exercise.id, exercise.name)
  const guide = esGuide ?? info?.[(lang === 'zh' ? 'zh' : 'en')]
  const muscles = libRecord ? dbMuscles(libRecord.primary) : musclesFor(exercise.id)
  const { family, group } = exerciseVisual(exercise.id, exercise.name)
  const primary = muscles.map((m) => muscleLabels[m][zh ? 1 : 0])
  const secondary = (libRecord ? dbMuscles(libRecord.secondary) : SECONDARY_MUSCLES[family]).filter((m) => !muscles.includes(m)).map((m) => muscleLabels[m][zh ? 1 : 0])
  const names = primary
  const mapLabel = names.length
    ? t('Target muscles: {list}', { list: names.join(', ') })
    : t('Muscles: not mapped')
  const cues = guide ? guide.steps : libI18n?.steps.length ? libI18n.steps : libRecord?.steps.length ? libRecord.steps : FALLBACK_CUES.map((cue) => t(cue))
  const tip = guide ? guide.tip : exercise.notes
  const mistakes = COMMON_MISTAKES[family]

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal ev-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={dialogRef} tabIndex={-1}>
        <span className="ev-sheet-grab" aria-hidden="true" />
        <div className="modal-head">
          <h2 id={titleId}>{name}</h2>
          <button type="button" className="icon-button" aria-label={t('Close')} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="ev-sheet-hero">
          <ExerciseDemo family={family} group={group} name={name} exerciseId={exercise.id} className="ev-sheet-demo" />
          <div className="ev-sheet-map">
            <CompactMuscleMap targets={muscles} size="sm" label={mapLabel} />
            <span className="ev-map-caption">{t('Target muscles')}</span>
          </div>
        </div>

        <div className="ev-sheet-stats">
          <div className="ev-stat"><span>{t('Sets')}</span><strong>{exercise.sets}</strong></div>
          <div className="ev-stat"><span>{t('Reps')}</span><strong>{tc(exercise.reps)}</strong></div>
          <div className="ev-stat"><span>{t('Rest')}</span><strong>{t('{n}s rest', { n: exercise.restSeconds })}</strong></div>
        </div>

        <div className="ev-sheet-section ev-sheet-muscles">
          <div className="ev-muscle-group">
            <p className="ev-muscle-label">{t('Primary muscles')}</p>
            <div className="ev-muscle-chips ev-sheet-chips">
              {exercise.category && <span className="ev-muscle-chip ev-category-chip">{tc(exercise.category)}</span>}
              {primary.length > 0
                ? primary.map((muscle) => <span key={`primary-${muscle}`} className="ev-muscle-chip">{muscle}</span>)
                : <span className="ev-muscle-chip ev-category-chip">{t('Muscles: not mapped')}</span>}
            </div>
          </div>
          {secondary.length > 0 && (
            <div className="ev-muscle-group">
              <p className="ev-muscle-label">{t('Secondary muscles')}</p>
              <div className="ev-muscle-chips ev-sheet-chips">
                {secondary.map((muscle) => <span key={`secondary-${muscle}`} className="ev-muscle-chip">{muscle}</span>)}
              </div>
            </div>
          )}
        </div>

        <div className="ev-sheet-section">
          <h3>{t('Form cues')}</h3>
          <ol className="ev-cues">
            {cues.map((cue, i) => (
              <li key={`${i}-${cue}`}>
                <span className="ev-cue-num" aria-hidden="true">{i + 1}</span>
                <span>{cue}</span>
              </li>
            ))}
          </ol>
          {tip && <p className="ev-sheet-tip"><strong>{t('Key cue')}</strong>{tip}</p>}
        </div>

        <div className="ev-sheet-section">
          <h3>{t('Common mistakes')}</h3>
          <ul className="ev-mistakes">
            {mistakes.map((mistake, i) => (
              <li key={`${i}-${mistake}`}>
                <span className="ev-mistake-mark" aria-hidden="true"><AlertTriangle size={16} /></span>
                <span>{t(mistake)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="ev-sheet-actions">
          <a className="ev-sheet-link" href={demoUrl(exercise.name, (lang === 'zh' ? 'zh' : 'en'), info?.zhName)} target="_blank" rel="noreferrer">
            <ExternalLink size={16} aria-hidden="true" />
            {lang === 'zh' ? t('Watch demos on Bilibili') : t('Watch demos on YouTube')}
          </a>
        </div>
        <p className="ev-sheet-note">{t('Stop if you feel sharp pain. Ask a qualified coach to check your form if you are unsure.')}</p>
      </div>
    </div>
  )
}
