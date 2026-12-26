import { useState } from 'react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { MUSCLES, muscleActivity, muscleLabels, musclesFor, type Muscle } from '../lib/muscles'
import { EXERCISES } from '../lib/training'
import { SectionTitle } from './ui'

type Region = { m: Muscle; d: string }
const FRONT: Region[] = [
  { m: 'shoulders', d: 'M44 50 Q31 44 25 65 L37 76 48 63Z M76 50 Q89 44 95 65 L83 76 72 63Z' },
  { m: 'chest', d: 'M46 52 L58 55 58 78 40 73Z M62 55 74 52 80 73 62 78Z' },
  { m: 'arms', d: 'M25 69 L37 79 30 112 21 128 15 122Z M95 69 83 79 90 112 99 128 105 122Z' },
  { m: 'core', d: 'M42 80 L78 80 72 115 48 115Z' },
  { m: 'quads', d: 'M47 119 L58 125 54 171 39 171 37 142Z M62 125 73 119 83 142 81 171 66 171Z' },
  { m: 'calves', d: 'M39 177 L54 177 48 219 37 219Z M66 177 81 177 83 219 72 219Z' },
]
const BACK: Region[] = [
  { m: 'shoulders', d: 'M44 50 Q31 44 25 65 L37 76 48 63Z M76 50 Q89 44 95 65 L83 76 72 63Z' },
  { m: 'back', d: 'M45 50 58 55 58 106 47 94 39 73Z M62 55 75 50 81 73 73 94 62 106Z' },
  { m: 'arms', d: 'M25 69 L37 79 30 112 21 128 15 122Z M95 69 83 79 90 112 99 128 105 122Z' },
  { m: 'glutes', d: 'M46 101 58 111 58 130 40 126Z M62 111 74 101 80 126 62 130Z' },
  { m: 'hamstrings', d: 'M40 131 58 134 54 171 39 171Z M62 134 80 131 81 171 66 171Z' },
  { m: 'calves', d: 'M39 177 L54 177 48 219 37 219Z M66 177 81 177 83 219 72 219Z' },
]
const BODY_OUTLINE = 'M51 39 69 39 78 47 94 58 103 96 108 130 98 139 87 116 78 91 83 129 86 158 82 176 87 218 94 229 72 229 60 180 48 229 26 229 33 218 38 176 34 158 37 129 42 91 33 116 22 139 12 130 17 96 26 58 42 47Z'

export type MuscleTone = 'highlight' | 'neutral' | 'fresh' | 'recovering' | 'tired'

/** Compact front/back body map for exercise highlights and freshness indicators. */
export function CompactMuscleMap({
  targets = [],
  tones,
  label,
  size = 'sm',
}: {
  targets?: Muscle[]
  tones?: Partial<Record<Muscle, MuscleTone>>
  label: string
  size?: 'xs' | 'sm' | 'md'
}) {
  const toneFor = (m: Muscle): MuscleTone => tones?.[m] ?? (targets.includes(m) ? 'highlight' : 'neutral')
  const figure = (regions: Region[]) => (
    <svg viewBox="0 0 120 235" aria-hidden="true" focusable="false" className="dt-mini-figure">
      <circle cx="60" cy="24" r="18" className="dt-mini-body" />
      <path d={BODY_OUTLINE} className="dt-mini-body" />
      {regions.map((r) => <path key={r.m} d={r.d} className={`dt-muscle dt-muscle--${toneFor(r.m)}`} />)}
    </svg>
  )
  return (
    <div className={`dt-mini-map dt-mini-map--${size}`} role="img" aria-label={label}>
      {figure(FRONT)}
      {figure(BACK)}
    </div>
  )
}

export function MuscleMap() {
  const { state } = useStore()
  const { lang, exName } = useI18n()
  const zh = lang === 'zh'
  const [selected, setSelected] = useState<Muscle>('chest')
  const activity = muscleActivity(state.logs)
  const record = activity[selected]
  const ranks = { Beginner: 0, Intermediate: 1, Advanced: 2 }
  const label = (m: Muscle) => muscleLabels[m][zh ? 1 : 0]
  const render = (regions: Region[], side: string) => (
    <div>
      <svg viewBox="0 0 120 235" role="img" aria-label={side}>
        <circle cx="60" cy="24" r="18" fill="var(--soft-2)" />
        <path d={BODY_OUTLINE} fill="var(--soft-2)" />
        {regions.map((r) => (
          <path
            key={r.m}
            d={r.d}
            fill={activity[r.m].sets ? '#22a875' : 'var(--line)'}
            fillOpacity={activity[r.m].sets ? Math.min(1, 0.35 + activity[r.m].sets / 18) : 1}
            stroke={selected === r.m ? 'var(--text)' : 'var(--surface)'}
            strokeWidth={selected === r.m ? 2 : 1}
            onClick={() => setSelected(r.m)}
          >
            <title>{label(r.m)}: {activity[r.m].sets}</title>
          </path>
        ))}
      </svg>
      <small>{side}</small>
    </div>
  )
  return (
    <section className="panel muscle-panel dt-muscle-panel">
      <SectionTitle
        title={zh ? '肌肉训练分布' : 'Muscle activity'}
        subtitle={zh ? '过去7天已完成的训练组数；不是医学恢复评分。' : 'Completed sets in the last 7 days; not a medical recovery score.'}
      />
      <div className="muscle-figures">{render(FRONT, zh ? '正面' : 'Front')}{render(BACK, zh ? '背面' : 'Back')}</div>
      <div className="muscle-select">
        {MUSCLES.map((m) => (
          <button
            type="button"
            key={m}
            className={m === selected ? 'chip active' : 'chip'}
            aria-pressed={m === selected}
            onClick={() => setSelected(m)}
          >
            {label(m)} · {activity[m].sets}
          </button>
        ))}
      </div>
      <div className="muscle-detail">
        <h3>{label(selected)} · {record.sets} {zh ? '组' : 'sets'}</h3>
        <p>{record.last ? (zh ? '最近训练：' : 'Last trained: ') + new Date(record.last).toLocaleDateString(zh ? 'zh-CN' : 'en-US') : (zh ? '暂无已记录的训练组。' : 'No recorded sets yet.')}</p>
        <p>{zh ? '可选动作：' : 'Exercise ideas: '}{EXERCISES.filter((e) => musclesFor(e.id).includes(selected) && e.equipment.includes(state.profile.equipment) && ranks[e.minLevel] <= ranks[state.profile.level]).slice(0, 4).map((e) => exName(e.id, e.name)).join(' · ') || '—'}</p>
        <small>{zh ? '一组复合动作可能涉及多个肌群；不包含无法识别的动作。' : 'Compound sets may count toward multiple muscles. Unmapped exercises are excluded.'}</small>
      </div>
    </section>
  )
}
