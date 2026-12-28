import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { uid, useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Modal } from './ui'
import { addDays, daysBetween, shortDate, today } from '../lib/dates'
import type { MedDose } from '../types'
import '../glp1.css'

const MEDS: MedDose['medication'][] = ['semaglutide', 'tirzepatide', 'liraglutide', 'other']
const MED_LABEL: Record<MedDose['medication'], string> = {
  semaglutide: 'Semaglutide',
  tirzepatide: 'Tirzepatide',
  liraglutide: 'Liraglutide',
  other: 'Other',
}
const SITES: NonNullable<MedDose['site']>[] = ['abdomen', 'thigh', 'arm']
const SITE_LABEL: Record<NonNullable<MedDose['site']>, string> = { abdomen: 'Abdomen', thigh: 'Thigh', arm: 'Arm' }
const EFFECTS = ['Nausea', 'Constipation', 'Fatigue', 'Reduced appetite', 'Heartburn'] as const

export function nextDoseDate(d: Pick<MedDose, 'medication' | 'date'>) {
  return addDays(d.date, d.medication === 'liraglutide' ? 1 : 7)
}

export function sortDoses(list: MedDose[]) {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function Glp1Card() {
  const { state, update } = useStore()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [medication, setMedication] = useState<MedDose['medication']>('semaglutide')
  const [dose, setDose] = useState('')
  const [date, setDate] = useState(today())
  const [site, setSite] = useState<MedDose['site']>()
  const [effects, setEffects] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const sorted = sortDoses(state.medLog)
  const last = sorted[0]
  const next = last ? nextDoseDate(last) : undefined
  const overdue = !!next && next < today()
  const rel = (d: string) => {
    const n = daysBetween(d, today())
    return n <= 0 ? t('Today') : n === 1 ? t('Yesterday') : t('{n} days ago', { n })
  }

  const resetForm = () => {
    setMedication('semaglutide')
    setDose('')
    setDate(today())
    setSite(undefined)
    setEffects([])
    setNote('')
    setError('')
  }

  const openModal = () => { resetForm(); setOpen(true) }

  const toggleEffect = (e: string) => setEffects((cur) => (cur.includes(e) ? cur.filter((x) => x !== e) : [...cur, e]))

  const save = (ev: FormEvent) => {
    ev.preventDefault()
    setError('')
    const mg = Number(dose)
    if (!dose.trim() || !Number.isFinite(mg) || mg < 0.05 || mg > 50) { setError(t('Enter a valid dose in mg.')); return }
    if (!date || date > today()) { setError(t('Choose a date that is not in the future.')); return }
    const entry: MedDose = {
      id: uid(),
      date,
      medication,
      doseMg: mg,
      ...(site ? { site } : {}),
      ...(effects.length ? { sideEffects: effects } : {}),
      ...(note.trim() ? { note: note.trim().slice(0, 200) } : {}),
      createdAt: new Date().toISOString(),
    }
    update((s) => ({ ...s, medLog: [...s.medLog, entry] }), t('Dose logged'))
    setOpen(false)
    resetForm()
  }

  const remove = (id: string) => {
    if (!confirm(t('Delete this dose?'))) return
    update((s) => ({ ...s, medLog: s.medLog.filter((d) => d.id !== id), deleted: [...s.deleted, id] }), t('Dose removed'))
  }

  return (
    <section className="panel glp1-card">
      <div className="glp1-head">
        <h2>{t('GLP-1 log')}</h2>
        <button type="button" className="primary-button" onClick={openModal}>{t('Log dose')}</button>
      </div>

      {last ? (
        <div className="glp1-summary">
          <div className="glp1-stat">
            <small>{t('Last dose')}</small>
            <strong>{t(MED_LABEL[last.medication])} {last.doseMg} mg</strong>
            <span>{shortDate(last.date)} · {rel(last.date)}</span>
          </div>
          <div className={`glp1-stat glp1-next${overdue ? ' overdue' : ''}`}>
            <small>{t('Next dose due')}</small>
            <strong data-testid="glp1-next-dose">{shortDate(next!)}</strong>
            {overdue && <span>{t('Overdue')}</span>}
          </div>
        </div>
      ) : (
        <p className="glp1-empty muted">{t('No doses logged yet.')}</p>
      )}

      {sorted.length > 0 && (
        <div className="glp1-history">
          <h3>{t('Dose history')}</h3>
          <ul>
            {sorted.slice(0, 8).map((d) => (
              <li key={d.id}>
                <div className="glp1-dose">
                  <strong>{t(MED_LABEL[d.medication])} {d.doseMg} mg</strong>
                  <small>
                    {shortDate(d.date)} · {rel(d.date)}
                    {d.site ? ` · ${t(SITE_LABEL[d.site])}` : ''}
                    {d.sideEffects?.length ? ` · ${d.sideEffects.map((x) => t(x)).join(', ')}` : ''}
                  </small>
                  {d.note && <small className="glp1-note">{d.note}</small>}
                </div>
                <button type="button" className="secondary-button danger small" aria-label={`${t('Delete')} ${shortDate(d.date)}`} onClick={() => remove(d.id)}>
                  <Trash2 size={15} />{t('Delete')}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="glp1-nudge">{t('On GLP-1 medication, prioritise protein to protect muscle: aim to hit your daily protein target.')}</p>
      <p className="glp1-disclaimer">{t("For tracking only. Follow your prescriber's instructions; OkiFit does not give dosing advice.")}</p>

      {open && (
        <Modal title={t('Log dose')} onClose={() => setOpen(false)}>
          <form className="glp1-form" onSubmit={save}>
            <label>
              {t('Medication')}
              <select value={medication} onChange={(e) => setMedication(e.target.value as MedDose['medication'])}>
                {MEDS.map((m) => <option key={m} value={m}>{t(MED_LABEL[m])}</option>)}
              </select>
            </label>
            <div className="glp1-form-row">
              <label>
                {t('Dose (mg)')}
                <input type="number" inputMode="decimal" step="0.05" min="0.05" max="50" required value={dose} onChange={(e) => setDose(e.target.value)} />
              </label>
              <label>
                {t('Date')}
                <input type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </div>
            <div className="glp1-field">
              <span>{t('Injection site (optional)')}</span>
              <div className="glp1-chips" role="group" aria-label={t('Injection site (optional)')}>
                {SITES.map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={site === s} onClick={() => setSite(site === s ? undefined : s)}>
                    {t(SITE_LABEL[s])}
                  </button>
                ))}
              </div>
            </div>
            <div className="glp1-field">
              <span>{t('Side effects (optional)')}</span>
              <div className="glp1-chips" role="group" aria-label={t('Side effects (optional)')}>
                {EFFECTS.map((e) => (
                  <button key={e} type="button" className="chip" aria-pressed={effects.includes(e)} onClick={() => toggleEffect(e)}>
                    {t(e)}
                  </button>
                ))}
                <button type="button" className="chip" aria-pressed={effects.length === 0} onClick={() => setEffects([])}>{t('None')}</button>
              </div>
            </div>
            <label>
              {t('Note (optional)')}
              <textarea rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {error && <p className="glp1-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setOpen(false)}>{t('Cancel')}</button>
              <button type="submit" className="primary-button">{t('Save dose')}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  )
}
