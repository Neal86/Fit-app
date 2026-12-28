import { MotionGuide } from './MotionGuide'
import { ExternalLink } from 'lucide-react'
import { Modal } from './ui'
import { useI18n } from '../i18n'
import { EXERCISE_INFO, demoUrl } from '../lib/exerciseInfo'
import { ES_EXGUIDE } from '../i18n/es'
import type { Exercise } from '../types'

/** Step-by-step form guide with a link to demonstration videos. */
export function ExerciseGuide({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const { t, tc, exName, lang } = useI18n()
  const base = exercise.id.replace(/-\d+$/, '')
  const info = EXERCISE_INFO[base]
  const esGuide = lang === 'es' ? ES_EXGUIDE[base] : undefined
  const name = exName(exercise.id, exercise.name)
  const guide = esGuide ?? info?.[(lang === 'zh' ? 'zh' : 'en')]
  const muscles = esGuide?.muscles ?? (info ? info.muscles[(lang === 'zh' ? 'zh' : 'en')] : tc(exercise.category))
  return (
    <Modal title={name} onClose={onClose}>
      <p className="muted">{muscles} · {exercise.sets} × {tc(exercise.reps)} · {t('{n}s rest', { n: exercise.restSeconds })}</p>
      <MotionGuide id={exercise.id} />
      {guide ? <>
        <ol className="guide-steps">{guide.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p className="guide-tip"><strong>{t('Key cue')}</strong>{guide.tip}</p>
      </> : exercise.notes ? <p>{exercise.notes}</p> : <p className="muted">{t('No written guide for this exercise yet.')}</p>}
      <a className="secondary-button guide-video" href={demoUrl(exercise.name, (lang === 'zh' ? 'zh' : 'en'), info?.zhName)} target="_blank" rel="noreferrer"><ExternalLink size={16} />{lang === 'zh' ? t('Watch demos on Bilibili') : t('Watch demos on YouTube')}</a>
      <p className="form-note">{t('Stop if you feel sharp pain. Ask a qualified coach to check your form if you are unsure.')}</p>
    </Modal>
  )
}
