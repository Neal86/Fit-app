import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Droplets, Info, Plus, Trash2 } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { MacroBar, PageHeader, Ring, SectionTitle } from '../components/ui'
import { AddFood } from '../components/AddFood'
import { dailyTargets, sumFoods } from '../lib/nutrition'
import { addDays, parseLocal, today } from '../lib/dates'
import type { FoodEntry, Meal } from '../types'

const MEALS: { key: Meal; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
]

export default function Nutrition() {
  const { state, update } = useStore()
  const [date, setDate] = useState(today())
  const [adding, setAdding] = useState<Meal>()
  const [showMath, setShowMath] = useState(false)
  const targets = dailyTargets(state.profile)
  const entries = useMemo(() => state.foodLog.filter((f) => f.date === date), [state.foodLog, date])
  const totals = sumFoods(entries)
  const water = state.water.filter((w) => w.date === date).reduce((s, w) => s + w.ml, 0)
  const isToday = date === today()
  const label = isToday ? 'Today' : date === addDays(today(), -1) ? 'Yesterday' : parseLocal(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

  const remove = (id: string) => update((s) => ({ ...s, foodLog: s.foodLog.filter((f) => f.id !== id), deleted: [...s.deleted, id] }), 'Entry removed')
  const addWater = (ml: number) => update((s) => ({ ...s, water: [...s.water, { id: uid(), date, ml }] }))
  const undoWater = () => {
    const last = [...state.water].reverse().find((w) => w.date === date)
    if (last) update((s) => ({ ...s, water: s.water.filter((w) => w.id !== last.id), deleted: [...s.deleted, last.id] }))
  }
  const addEntries = (items: Omit<FoodEntry, 'id' | 'date' | 'meal' | 'createdAt'>[], meal: Meal) => {
    const now = new Date().toISOString()
    update((s) => ({ ...s, foodLog: [...s.foodLog, ...items.map((i) => ({ ...i, id: uid(), date, meal, createdAt: now }))] }), `${items.length === 1 ? items[0].name : `${items.length} items`} added`)
    setAdding(undefined)
  }

  return (
    <section>
      <PageHeader eyebrow="Nutrition" title="Food log" subtitle="Hit your protein, stay near your calories, and the rest follows."
        action={<div className="date-nav">
          <button className="icon-button" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
          <button className="date-label" onClick={() => setDate(today())}>{label}</button>
          <button className="icon-button" aria-label="Next day" disabled={isToday} onClick={() => setDate(addDays(date, 1))}><ChevronRight /></button>
        </div>} />

      <div className="panel nutrition-top">
        <Ring value={totals.kcal} max={targets.kcal} label="kcal eaten" sub={`${Math.max(0, targets.kcal - totals.kcal).toLocaleString()} left`} size={150} />
        <div className="macro-stack">
          <MacroBar label="Protein" value={totals.protein} target={targets.protein} color="#3b82f6" />
          <MacroBar label="Carbs" value={totals.carbs} target={targets.carbs} color="#f59e0b" />
          <MacroBar label="Fat" value={totals.fat} target={targets.fat} color="#ec4899" />
          <button className="link-button" onClick={() => setShowMath(!showMath)}><Info size={14} />How targets are set</button>
          {showMath && <p className="form-note">Resting rate (Mifflin–St Jeor) {targets.bmr} kcal × activity = {targets.tdee} kcal maintenance. Adjusted for "{state.profile.goal}"{state.profile.calorieAdjustment ? ` and a ${state.profile.calorieAdjustment > 0 ? '+' : ''}${state.profile.calorieAdjustment} kcal coach adjustment` : ''}: about {targets.weeklyChangeKg > 0 ? '+' : ''}{targets.weeklyChangeKg} kg/week. Protein is set from body weight; fat ≥25% of calories; carbs fill the rest.</p>}
        </div>
      </div>
      {targets.warnings.map((w) => <p key={w} className="form-note warn">{w}</p>)}

      <div className="panel water-card">
        <Droplets />
        <div><strong>{(water / 1000).toFixed(2)} L</strong><small>of {(state.preferences.waterTargetMl / 1000).toFixed(1)} L water</small></div>
        <i className="goal-track"><b style={{ width: `${Math.min(100, (water / state.preferences.waterTargetMl) * 100)}%`, background: '#06b6d4' }} /></i>
        <div className="water-actions">
          <button className="secondary-button small" onClick={() => addWater(250)}>+250 ml</button>
          <button className="secondary-button small" onClick={() => addWater(500)}>+500 ml</button>
          {water > 0 && <button className="link-button" onClick={undoWater}>Undo</button>}
        </div>
      </div>

      {MEALS.map((m) => {
        const items = entries.filter((e) => e.meal === m.key)
        const t = sumFoods(items)
        return (
          <div className="panel meal-card" key={m.key}>
            <SectionTitle title={m.label} subtitle={items.length ? `${t.kcal} kcal · P ${Math.round(t.protein)} · C ${Math.round(t.carbs)} · F ${Math.round(t.fat)}` : 'Nothing logged'} action={<button className="secondary-button small" onClick={() => setAdding(m.key)}><Plus size={16} />Add</button>} />
            {items.length > 0 && <ul className="food-list">
              {items.map((f) => (
                <li key={f.id}>
                  <span><strong>{f.name}</strong><small>{f.grams ? `${Math.round(f.grams)} g · ` : ''}P {Math.round(f.protein)} · C {Math.round(f.carbs)} · F {Math.round(f.fat)}{f.source === 'ai' || f.source === 'photo' ? ' · AI estimate' : ''}</small></span>
                  <b>{f.kcal}</b>
                  <button className="icon-button danger" aria-label={`Remove ${f.name}`} onClick={() => remove(f.id)}><Trash2 /></button>
                </li>
              ))}
            </ul>}
          </div>
        )
      })}

      {adding && <AddFood meal={adding} onClose={() => setAdding(undefined)} onAdd={addEntries} />}
    </section>
  )
}
