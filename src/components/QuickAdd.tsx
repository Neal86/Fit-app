import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Droplets, Dumbbell, MessageSquareText, Repeat, ScanBarcode, Scale, Search, Sparkles, UtensilsCrossed } from 'lucide-react'
import { Modal } from './ui'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { nextWorkout } from '../lib/training'
import { today } from '../lib/dates'
import type { FoodEntry, Meal } from '../types'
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

  const h = new Date().getHours()
  const slot: Meal = h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'
  // The most recent meal logged (same date and meal slot as the newest entry).
  const latest = [...state.foodLog].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const lastMeal = latest ? state.foodLog.filter((f) => f.date === latest.date && f.meal === latest.meal) : []
  const common = [...state.foodLog].reverse().filter(f=>f.meal===slot).reduce<FoodEntry[]>((a,f)=>{if(!a.some(x=>x.name===f.name))a.push(f);return a},[]).slice(0,3)
  const logItems = (items: Pick<FoodEntry, 'name' | 'grams' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'source'>[], label: string) => {
    const now = new Date().toISOString()
    update((s) => ({ ...s, foodLog: [...s.foodLog, ...items.map((i) => ({ name: i.name, grams: i.grams, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat, source: i.source ?? 'library', id: uid(), date: today(), meal: slot, createdAt: now }))] }), t('{name} added', { name: label }))
    track('food_logged')
    onClose()
  }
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
        {lastMeal.length > 0 && <button className="quick-tile" onClick={() => logItems(lastMeal, t('Last meal'))}><Repeat /><strong>{t('Repeat last meal')}</strong><small>{t(lastMeal.length === 1 ? '1 item · {kcal} kcal' : '{n} items · {kcal} kcal', { n: lastMeal.length, kcal: Math.round(lastMeal.reduce((s, f) => s + f.kcal, 0)) })}</small></button>}
        {state.savedMeals.slice(0, 3).map((m) => <button key={m.id} className="quick-tile" onClick={() => logItems(m.items, m.name)}><UtensilsCrossed /><strong>{m.name}</strong><small>{Math.round(m.items.reduce((s, i) => s + i.kcal, 0))} kcal</small></button>)}
        {next && <button className="quick-tile" onClick={() => { onClose(); navigate(`/train/${next.id}`) }}><Dumbbell /><strong>{t('Start workout')}</strong><small>{tc(next.title)}</small></button>}
      </div>
      {common.length>0&&<div className="quick-common"><h3>{t('Recent')} · {t(slot==='snack'?'Snack':slot[0].toUpperCase()+slot.slice(1))}</h3>{common.map(f=><button className="secondary-button small" key={f.id} onClick={()=>logItems([f],f.name)}>{f.name} · {f.kcal} kcal</button>)}</div>}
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
