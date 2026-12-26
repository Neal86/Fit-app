import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Pause, Play, Repeat2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { FAMILY_DEMO_DURATION } from './demoData'
import { exercisePhotosFor } from './exercisePhotos'
import type { ExerciseFamily, MuscleGroup } from './exerciseVisual'
import './exercise-visual.css'

const floor = <line className="ev-floor" x1="14" y1="86" x2="106" y2="86" />
const head = (cx: number, cy: number, r = 7) => <circle className="ev-head" cx={cx} cy={cy} r={r} />

type PoseSet = { start: ReactNode; end: ReactNode }

const POSES: Record<ExerciseFamily, PoseSet> = {
  squat: {
    start: (
      <>
        {floor}
        {head(58, 20)}
        <path className="ev-line" d="M58 28 L56 48" />
        <path className="ev-line" d="M56 48 L52 66 L54 82 L64 84" />
        <path className="ev-line" d="M58 48 L58 66 L60 82 L70 84" />
        <path className="ev-line" d="M58 32 L66 38" />
        <path className="ev-gear" d="M44 30 L74 30" />
        <circle className="ev-gear-fill" cx="42" cy="30" r="5" />
        <circle className="ev-gear-fill" cx="76" cy="30" r="5" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(64, 34)}
        <path className="ev-line" d="M62 42 L54 58" />
        <path className="ev-line" d="M54 58 L38 68 L52 84 L62 86" />
        <path className="ev-line" d="M58 58 L46 72 L58 84 L68 86" />
        <path className="ev-line" d="M62 46 L68 52" />
        <path className="ev-gear" d="M46 44 L76 44" />
        <circle className="ev-gear-fill" cx="44" cy="44" r="5" />
        <circle className="ev-gear-fill" cx="78" cy="44" r="5" />
      </>
    ),
  },
  hinge: {
    start: (
      <>
        {floor}
        {head(60, 16)}
        <path className="ev-line" d="M60 24 L58 52" />
        <path className="ev-line" d="M58 52 L60 70 L62 84 L72 86" />
        <path className="ev-line" d="M54 52 L56 70 L58 84 L68 86" />
        <path className="ev-line" d="M60 28 L60 52" />
        <path className="ev-gear" d="M48 52 L72 52" />
        <circle className="ev-gear-fill" cx="45" cy="52" r="5" />
        <circle className="ev-gear-fill" cx="75" cy="52" r="5" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(80, 34)}
        <path className="ev-line" d="M76 40 L56 52" />
        <path className="ev-line" d="M56 52 L58 70 L60 84 L70 86" />
        <path className="ev-line" d="M52 52 L54 70 L56 84 L66 86" />
        <path className="ev-line" d="M74 42 L66 66" />
        <path className="ev-gear" d="M54 68 L78 68" />
        <circle className="ev-gear-fill" cx="51" cy="68" r="5" />
        <circle className="ev-gear-fill" cx="81" cy="68" r="5" />
      </>
    ),
  },
  lunge: {
    start: (
      <>
        {floor}
        {head(58, 18)}
        <path className="ev-line" d="M58 26 L58 50" />
        <path className="ev-line" d="M58 50 L56 68 L58 84 L68 86" />
        <path className="ev-line" d="M60 50 L64 68 L66 84 L76 86" />
        <path className="ev-line" d="M58 32 L50 44" />
        <path className="ev-line" d="M58 32 L66 42" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(58, 28)}
        <path className="ev-line" d="M58 36 L58 58" />
        <path className="ev-line" d="M58 58 L44 64 L40 84 L52 86" />
        <path className="ev-line" d="M58 58 L70 72 L80 84 L90 86" />
        <path className="ev-line" d="M58 42 L50 52" />
        <path className="ev-line" d="M58 42 L68 50" />
      </>
    ),
  },
  push: {
    start: (
      <>
        {floor}
        <path className="ev-gear" d="M30 72 L82 72 M38 72 L38 86 M74 72 L74 86" />
        {head(94, 64)}
        <path className="ev-line" d="M86 66 L48 66" />
        <path className="ev-line" d="M48 66 L40 72 L44 84 L54 86" />
        <path className="ev-line" d="M74 62 L84 66 L74 50" />
        <path className="ev-gear" d="M60 50 L88 50" />
        <circle className="ev-gear-fill" cx="58" cy="50" r="4.5" />
        <circle className="ev-gear-fill" cx="90" cy="50" r="4.5" />
      </>
    ),
    end: (
      <>
        {floor}
        <path className="ev-gear" d="M30 72 L82 72 M38 72 L38 86 M74 72 L74 86" />
        {head(94, 64)}
        <path className="ev-line" d="M86 66 L48 66" />
        <path className="ev-line" d="M48 66 L40 72 L44 84 L54 86" />
        <path className="ev-line" d="M74 62 L74 46 L74 34" />
        <path className="ev-gear" d="M60 34 L88 34" />
        <circle className="ev-gear-fill" cx="58" cy="34" r="4.5" />
        <circle className="ev-gear-fill" cx="90" cy="34" r="4.5" />
      </>
    ),
  },
  overhead: {
    start: (
      <>
        {floor}
        {head(58, 22)}
        <path className="ev-line" d="M58 30 L58 56" />
        <path className="ev-line" d="M58 56 L52 72 L50 84 L60 86" />
        <path className="ev-line" d="M60 56 L66 72 L68 84 L78 86" />
        <path className="ev-line" d="M58 36 L46 34" />
        <path className="ev-line" d="M58 36 L70 34" />
        <path className="ev-gear" d="M44 34 L74 34" />
        <circle className="ev-gear-fill" cx="42" cy="34" r="4.5" />
        <circle className="ev-gear-fill" cx="76" cy="34" r="4.5" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(58, 26)}
        <path className="ev-line" d="M58 34 L58 58" />
        <path className="ev-line" d="M58 58 L54 72 L52 84 L62 86" />
        <path className="ev-line" d="M60 58 L64 72 L66 84 L76 86" />
        <path className="ev-line" d="M56 36 L48 14" />
        <path className="ev-line" d="M62 36 L70 14" />
        <path className="ev-gear" d="M40 12 L78 12" />
        <circle className="ev-gear-fill" cx="38" cy="12" r="5" />
        <circle className="ev-gear-fill" cx="80" cy="12" r="5" />
      </>
    ),
  },
  pull: {
    start: (
      <>
        {floor}
        {head(80, 30)}
        <path className="ev-line" d="M76 36 L56 50" />
        <path className="ev-line" d="M56 50 L58 68 L60 84 L70 86" />
        <path className="ev-line" d="M52 50 L54 68 L56 84 L66 86" />
        <path className="ev-line" d="M74 40 L68 62" />
        <path className="ev-gear" d="M54 64 L78 64" />
        <circle className="ev-gear-fill" cx="51" cy="64" r="4.5" />
        <circle className="ev-gear-fill" cx="81" cy="64" r="4.5" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(80, 30)}
        <path className="ev-line" d="M76 36 L56 50" />
        <path className="ev-line" d="M56 50 L58 68 L60 84 L70 86" />
        <path className="ev-line" d="M52 50 L54 68 L56 84 L66 86" />
        <path className="ev-line" d="M74 40 L84 52 L66 50" />
        <path className="ev-gear" d="M54 50 L78 50" />
        <circle className="ev-gear-fill" cx="51" cy="50" r="4.5" />
        <circle className="ev-gear-fill" cx="81" cy="50" r="4.5" />
      </>
    ),
  },
  pullup: {
    start: (
      <>
        {floor}
        <path className="ev-gear" d="M34 12 L86 12" />
        {head(60, 30)}
        <path className="ev-line" d="M54 28 L48 14" />
        <path className="ev-line" d="M66 28 L72 14" />
        <path className="ev-line" d="M60 38 L60 58" />
        <path className="ev-line" d="M60 58 L56 72 L52 84" />
        <path className="ev-line" d="M60 58 L64 72 L68 84" />
      </>
    ),
    end: (
      <>
        {floor}
        <path className="ev-gear" d="M34 12 L86 12" />
        {head(60, 20)}
        <path className="ev-line" d="M54 24 L45 17 L48 14" />
        <path className="ev-line" d="M66 24 L75 17 L72 14" />
        <path className="ev-line" d="M60 28 L60 50" />
        <path className="ev-line" d="M60 50 L56 66 L52 80" />
        <path className="ev-line" d="M60 50 L64 66 L68 80" />
      </>
    ),
  },
  curl: {
    start: (
      <>
        {floor}
        {head(58, 18)}
        <path className="ev-line" d="M58 26 L58 52" />
        <path className="ev-line" d="M58 52 L54 70 L54 84 L64 86" />
        <path className="ev-line" d="M60 52 L64 70 L64 84 L74 86" />
        <path className="ev-line" d="M58 32 L58 48 L58 58" />
        <path className="ev-gear" d="M50 60 L66 60" />
        <circle className="ev-gear-fill" cx="48" cy="60" r="4.5" />
        <circle className="ev-gear-fill" cx="68" cy="60" r="4.5" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(58, 18)}
        <path className="ev-line" d="M58 26 L58 52" />
        <path className="ev-line" d="M58 52 L54 70 L54 84 L64 86" />
        <path className="ev-line" d="M60 52 L64 70 L64 84 L74 86" />
        <path className="ev-line" d="M58 32 L58 48 L72 40" />
        <path className="ev-gear" d="M64 40 L80 40" />
        <circle className="ev-gear-fill" cx="62" cy="40" r="4.5" />
        <circle className="ev-gear-fill" cx="82" cy="40" r="4.5" />
      </>
    ),
  },
  triceps: {
    start: (
      <>
        {floor}
        <path className="ev-gear" d="M86 10 L86 86" />
        {head(52, 16)}
        <path className="ev-line" d="M52 24 L52 52" />
        <path className="ev-line" d="M52 52 L48 70 L48 84 L58 86" />
        <path className="ev-line" d="M54 52 L58 70 L58 84 L68 86" />
        <path className="ev-line" d="M52 30 L64 34 L74 30" />
        <path className="ev-gear" d="M84 12 L76 28" />
        <path className="ev-gear" d="M70 30 L78 30" />
      </>
    ),
    end: (
      <>
        {floor}
        <path className="ev-gear" d="M86 10 L86 86" />
        {head(52, 16)}
        <path className="ev-line" d="M52 24 L52 52" />
        <path className="ev-line" d="M52 52 L48 70 L48 84 L58 86" />
        <path className="ev-line" d="M54 52 L58 70 L58 84 L68 86" />
        <path className="ev-line" d="M52 30 L58 46 L66 60" />
        <path className="ev-gear" d="M84 12 L69 58" />
        <path className="ev-gear" d="M62 60 L70 60" />
      </>
    ),
  },
  core: {
    start: (
      <>
        {floor}
        {head(34, 66)}
        <path className="ev-line" d="M42 68 L66 72" />
        <path className="ev-line" d="M66 72 L82 58 L90 84 L100 86" />
        <path className="ev-line" d="M46 66 L56 58" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(46, 48)}
        <path className="ev-line" d="M54 54 L68 72" />
        <path className="ev-line" d="M68 72 L84 58 L92 84 L102 86" />
        <path className="ev-line" d="M56 52 L68 50" />
      </>
    ),
  },
  calves: {
    start: (
      <>
        {floor}
        <path className="ev-gear" d="M42 84 L78 84" />
        {head(58, 18)}
        <path className="ev-line" d="M58 26 L58 52" />
        <path className="ev-line" d="M58 52 L54 68 L54 82 L64 84" />
        <path className="ev-line" d="M60 52 L64 68 L64 82 L74 84" />
        <path className="ev-line" d="M58 32 L52 46" />
        <path className="ev-line" d="M58 32 L64 46" />
      </>
    ),
    end: (
      <>
        {floor}
        <path className="ev-gear" d="M42 84 L78 84" />
        {head(58, 10)}
        <path className="ev-line" d="M58 18 L58 44" />
        <path className="ev-line" d="M58 44 L54 62 L54 74 L60 84" />
        <path className="ev-line" d="M60 44 L64 62 L64 74 L70 84" />
        <path className="ev-line" d="M58 24 L52 38" />
        <path className="ev-line" d="M58 24 L64 38" />
      </>
    ),
  },
  cardio: {
    start: (
      <>
        {floor}
        <path className="ev-gear" d="M22 86 L92 86 M40 86 L44 60 M36 56 L54 56 M80 86 L76 44 M68 44 L82 44" />
        <circle className="ev-gear-fill" cx="60" cy="72" r="3.4" />
        {head(58, 20)}
        <path className="ev-line" d="M58 28 L52 56" />
        <path className="ev-line" d="M52 56 L64 64 L58 74" />
        <path className="ev-line" d="M52 56 L60 68 L54 72" />
        <path className="ev-line" d="M58 32 L68 44" />
      </>
    ),
    end: (
      <>
        {floor}
        <path className="ev-gear" d="M22 86 L92 86 M40 86 L44 60 M36 56 L54 56 M80 86 L76 44 M68 44 L82 44" />
        <circle className="ev-gear-fill" cx="60" cy="72" r="3.4" />
        {head(58, 18)}
        <path className="ev-line" d="M58 26 L52 54" />
        <path className="ev-line" d="M52 54 L62 62 L60 74" />
        <path className="ev-line" d="M52 54 L48 66 L60 72" />
        <path className="ev-line" d="M58 30 L68 42" />
      </>
    ),
  },
  mobility: {
    start: (
      <>
        {floor}
        {head(36, 46)}
        <path className="ev-line" d="M44 50 L80 50" />
        <path className="ev-line" d="M48 52 L48 84" />
        <path className="ev-line" d="M80 50 L76 68 L74 84" />
        <path className="ev-gear" d="M70 84 L82 86" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(38, 52)}
        <path className="ev-line" d="M46 54 Q62 36 80 52" />
        <path className="ev-line" d="M48 56 L48 84" />
        <path className="ev-line" d="M80 52 L76 68 L74 84" />
        <path className="ev-gear" d="M70 84 L82 86" />
      </>
    ),
  },
  fallback: {
    start: (
      <>
        {floor}
        {head(60, 18)}
        <path className="ev-line" d="M60 26 L60 52" />
        <path className="ev-line" d="M60 52 L54 70 L54 84 L64 86" />
        <path className="ev-line" d="M62 52 L66 70 L66 84 L76 86" />
        <path className="ev-line" d="M60 32 L48 46" />
        <path className="ev-line" d="M60 32 L72 46" />
        <circle className="ev-gear-fill" cx="46" cy="48" r="4" />
        <circle className="ev-gear-fill" cx="74" cy="48" r="4" />
      </>
    ),
    end: (
      <>
        {floor}
        {head(60, 18)}
        <path className="ev-line" d="M60 26 L60 52" />
        <path className="ev-line" d="M60 52 L54 70 L54 84 L64 86" />
        <path className="ev-line" d="M62 52 L66 70 L66 84 L76 86" />
        <path className="ev-line" d="M60 32 L46 30" />
        <path className="ev-line" d="M60 32 L74 30" />
        <circle className="ev-gear-fill" cx="44" cy="29" r="4" />
        <circle className="ev-gear-fill" cx="76" cy="29" r="4" />
      </>
    ),
  },
}

function prefersReduced() {
  if (typeof window === 'undefined') return false
  const mq = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return mq || document.documentElement.dataset.motion === 'reduced'
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReduced)
  useEffect(() => {
    const update = () => setReduced(prefersReduced())
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    mq?.addEventListener?.('change', update)
    const observer = typeof MutationObserver !== 'undefined' ? new MutationObserver(update) : null
    observer?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    update()
    return () => {
      mq?.removeEventListener?.('change', update)
      observer?.disconnect()
    }
  }, [])
  return reduced
}

/** Looping start-to-end form demo. Under reduced motion it shows a static pose and steps on tap. */
export function ExerciseDemo({
  family,
  group: _group,
  name,
  exerciseId,
  controls = true,
  className,
}: {
  family: ExerciseFamily
  group: MuscleGroup
  name: string
  exerciseId?: string
  controls?: boolean
  className?: string
}) {
  const { t } = useI18n()
  const reduced = useReducedMotion()
  const [playing, setPlaying] = useState(true)
  const [pose, setPose] = useState<'start' | 'end'>('end')
  const photos = exerciseId ? exercisePhotosFor(exerciseId) : undefined
  const poses = POSES[family]
  const style = { '--ev-demo-dur': FAMILY_DEMO_DURATION[family] } as CSSProperties
  const stateClass = reduced ? ' is-static' : playing ? '' : ' is-paused'

  if (photos) {
    const [startPhoto, endPhoto] = photos
    const startAlt = t('{name} - start position', { name })
    const endAlt = t('{name} - end position', { name })
    return (
      <div className={`ev-demo${className ? ` ${className}` : ''}`}>
        <div className="ev-demo-stage ev-photo-stage">
          <div className={`ev-photo-frame${stateClass}`} data-pose={reduced ? pose : 'loop'}>
            {reduced ? (
              <img
                className="ev-photo ev-photo-static"
                src={pose === 'end' ? startPhoto : endPhoto}
                alt={pose === 'end' ? startAlt : endAlt}
                width={850}
                height={567}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <>
                <img
                  className="ev-photo ev-photo-start"
                  src={startPhoto}
                  alt={startAlt}
                  width={850}
                  height={567}
                  loading="lazy"
                  decoding="async"
                />
                <img
                  className="ev-photo ev-photo-end"
                  src={endPhoto}
                  alt={endAlt}
                  width={850}
                  height={567}
                  loading="lazy"
                  decoding="async"
                />
              </>
            )}
          </div>
        </div>
        <svg
          className={`ev-demo-svg ev-thumb--lg ev-demo-svg-fallback${stateClass}`}
          viewBox="0 0 120 96"
          aria-label={name}
          aria-hidden="true"
          focusable="false"
          data-family={family}
          data-pose={reduced ? pose : 'loop'}
          style={style}
        >
          <g className="ed-pose">{poses[pose]}</g>
        </svg>
        {controls && (reduced ? (
          <button
            type="button"
            className="ev-demo-button"
            onClick={() => setPose((p) => (p === 'end' ? 'start' : 'end'))}
          >
            <Repeat2 size={16} aria-hidden="true" />
            {t('Step through demo')}
          </button>
        ) : (
          <button
            type="button"
            className="ev-demo-button"
            aria-pressed={playing}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            {playing ? t('Pause demo') : t('Play demo')}
          </button>
        ))}
        <p className="ev-photo-credit">{t('Photo: free-exercise-db (public domain)')}</p>
      </div>
    )
  }

  return (
    <div className={`ev-demo${className ? ` ${className}` : ''}`}>
      <div className="ev-demo-stage">
        <svg
          className={`ev-demo-svg ev-thumb--lg${stateClass}`}
          viewBox="0 0 120 96"
          role="img"
          aria-label={name}
          data-family={family}
          data-pose={reduced ? pose : 'loop'}
          style={style}
        >
          {reduced ? (
            <g className="ed-pose">{poses[pose]}</g>
          ) : (
            <>
              <g className="ed-pose ed-pose-start">{poses.start}</g>
              <g className="ed-pose ed-pose-end">{poses.end}</g>
            </>
          )}
        </svg>
      </div>
      {controls && (reduced ? (
        <button
          type="button"
          className="ev-demo-button"
          onClick={() => setPose((p) => (p === 'end' ? 'start' : 'end'))}
        >
          <Repeat2 size={16} aria-hidden="true" />
          {t('Step through demo')}
        </button>
      ) : (
        <button
          type="button"
          className="ev-demo-button"
          aria-pressed={playing}
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {playing ? t('Pause demo') : t('Play demo')}
        </button>
      ))}
    </div>
  )
}
