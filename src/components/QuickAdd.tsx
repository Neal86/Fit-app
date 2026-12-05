import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Droplets, Dumbbell, MessageSquareText, ScanBarcode, Scale, Search, Sparkles } from 'lucide-react'
import { Modal } from './ui'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { nextWorkout } from '../lib/training'
import { today } from '../lib/dates'
import { track } from '../lib/telemetry'
import { fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'

type FoodTab = 'search' | 'ai' | 'photo' | 'barcode'

/** One tap to any common log — the "+" in the navigation. */
export function QuickAdd({ onClose }: { onClose: () => void }) {
  const { state, update, isPro } = useStore()
  const { t, tc } = useI18n()
  const navigate = useNavigate()
  const [weight, setWeight] = useState<number>()
  const p = state.profile
  const next = nextWorkout(state.workouts, state.logs)

  const food = (tab: FoodTab) => { onClose(); navigate('/nutrition', { state: { add: tab } }) }
  const water = () => {
    update((s) => ({ ...s, water: [...s.water, { id: uid(), date: today(), ml: 250 }] }), t('+250 ml water'))
    onClose()
  }
  const saveWeight = (e: React.FormEvent) => {
    e.preventDefault()
    const kg = Math.round(fromDisplayWeight(Number(weight), p.unit) * 10) / 10
    if (!(kg >= 30 && kg <= 300)) return
    update((s) => ({
      ...s,
      profile: { ...s.profile, weightKg: kg },
      weightHistory: [...s.weightHistory.filter((w) => w.date !== today()), { id: uid(), date: today(), weightKg: kg }].sort((a, b) => a.date.localeCompare(b.date)),
    }), t('Weight logged'))
    track('weight_logged')
    onClose()
  }

  const ai = !isPro && <i className="mini-pro"><Sparkles size={10} />AI</i>
  return (
    <Modal title={t('Log something')} onClose={onClose}>
      <div className="quick-grid">
        <button className="quick-tile featured" onClick={() => food('photo')}><Camera />{ai}<strong>{t('Snap a meal')}</strong><small>{t('Photo → calories')}</small></button>
        <button className="quick-tile" onClick={() => food('ai')}><MessageSquareText />{ai}<strong>{t('Describe a meal')}</strong><small>{t('Type it, AI counts it')}</small></button>
        <button className="quick-tile" onClick={() => food('search')}><Search /><strong>{t('Search food')}</strong><small>{t('Library & recents')}</small></button>
        <button className="quick-tile" onClick={() => food('barcode')}><ScanBarcode /><strong>{t('Scan barcode')}</strong><small>{t('Packaged food')}</small></button>
        <button className="quick-tile" onClick={water}><Droplets /><strong>{t('Water')}</strong><small>+250 ml</small></button>
        {next && <button className="quick-tile" onClick={() => { onClose(); navigate(`/train/${next.id}`) }}><Dumbbell /><strong>{t('Start workout')}</strong><small>{tc(next.title)}</small></button>}
      </div>
      <form className="quick-weight" onSubmit={saveWeight}>
        <Scale size={18} />
        <label htmlFor="qa-weight">{t('Weight')}</label>
        <input id="qa-weight" type="number" inputMode="decimal" step=".1" placeholder={String(toDisplayWeight(p.weightKg, p.unit))} value={weight ?? ''} onChange={(e) => setWeight(e.target.value ? Number(e.target.value) : undefined)} />
        <span>{wUnit(p.unit)}</span>
        <button className="primary-button small" disabled={!weight}>{t('Save')}</button>
      </form>
    </Modal>
  )
}
