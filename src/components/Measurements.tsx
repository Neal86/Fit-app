import { useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { uid, useStore } from '../storeContext'
import { today, shortDate } from '../lib/dates'
import { LineChart, SectionTitle } from './ui'
import type { Measurement } from '../types'

const kinds = ['waist', 'hip', 'chest', 'upperArm', 'thigh'] as const
const labels: Record<Measurement['kind'], [string, string]> = {
  waist: ['Waist', '腰围'],
  hip: ['Hip', '臀围'],
  chest: ['Chest', '胸围'],
  upperArm: ['Upper arm', '上臂围'],
  thigh: ['Thigh', '大腿围'],
}

export function Measurements() {
  const { state, update } = useStore()
  const { t } = useI18n()
  const imperial = state.profile.unit === 'imperial'
  const [kind, setKind] = useState<Measurement['kind']>('waist')
  const [value, setValue] = useState('')
  const labelOf = (k: Measurement['kind']) => k === 'chest' ? t('{m}Chest', { m: '' }) : t(labels[k][0])
  const factor = imperial ? 2.54 : 1, unit = imperial ? 'in' : 'cm', label = labelOf(kind)
  const items = state.measurements.filter((m) => m.kind === kind).sort((a, b) => a.date.localeCompare(b.date))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const cm = Number(value) * factor
    if (!(cm >= 10 && cm <= 300)) return
    update((s) => ({
      ...s,
      measurements: [
        ...s.measurements.filter((m) => m.kind !== kind || m.date !== today()),
        { id: s.measurements.find((m) => m.kind === kind && m.date === today())?.id ?? uid(), date: today(), kind, cm: Math.round(cm * 10) / 10 },
      ],
    }))
    setValue('')
  }

  return (
    <section className="panel pv-card pv-measurements">
      <SectionTitle
        title={t('Body measurements')}
        subtitle={t('Optional manual measurements. Syncs with your account when signed in; not publicly shared.')}
      />
      <form className="form pv-measure-form" onSubmit={submit}>
        <label>
          {t('Measurement')}
          <select value={kind} onChange={(e) => setKind(e.target.value as Measurement['kind'])}>
            {kinds.map((k) => <option key={k} value={k}>{labelOf(k)}</option>)}
          </select>
        </label>
        <label>
          {label} ({unit})
          <input type="number" inputMode="decimal" min={10 / factor} max={300 / factor} step=".1" required value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        <button className="primary-button">{t('Save measurement')}</button>
      </form>
      {items.length >= 2 && (
        <div className="pv-mini-chart">
          <LineChart points={items.map((m) => ({ x: shortDate(m.date), y: m.cm / factor }))} format={(v) => v.toFixed(1)} />
        </div>
      )}
      <div className="measurement-history">
        {items.slice(-10).reverse().map((m) => (
          <div key={m.id}>
            <span>{m.date}</span>
            <strong>{(m.cm / factor).toFixed(1)} {unit}</strong>
            <button
              className="link-button danger"
              onClick={() => update((s) => ({ ...s, measurements: s.measurements.filter((x) => x.id !== m.id), deleted: [...s.deleted, m.id] }))}
            >
              {t('Delete')}
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
