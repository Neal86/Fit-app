import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, RefreshCw, Sparkles } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { track } from '../lib/telemetry'
import { Modal, PageHeader } from '../components/ui'
import { AddFood, type AddTab } from '../components/AddFood'
import { sumFoods } from '../lib/nutrition'
import { dayTargets } from '../lib/coach'
import { addDays, localDate, parseLocal, today } from '../lib/dates'
import { canScan } from '../lib/barcode'
import { FoodHero } from '../components/nutrition/FoodHero'
import { FastLog, type FrequentFood } from '../components/nutrition/FastLog'
import { MealCard } from '../components/nutrition/MealCard'
import { WaterCard } from '../components/nutrition/WaterCard'
import { FoodSkeleton } from '../components/nutrition/FoodSkeleton'
import { DayGhost } from '../components/nutrition/DayGhost'
import { MealPlanSheet } from '../components/MealPlanSheet'
import type { FoodEntry, Meal } from '../types'
import '../food-visual.css'
import '../components/nutrition/food-cal.css'

const MEALS: { key: Meal; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
]

const mealForNow = (): Meal => {
  const h = new Date().getHours()
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'
}

export default function Nutrition() {
  const { state, update, notify, syncStatus, syncNow, isPro, showUpgrade } = useStore()
  const { t, locale } = useI18n()
  const [editing, setEditing] = useState<FoodEntry>()
  const [portion, setPortion] = useState('')
  const [date, setDate] = useState(today())
  const [adding, setAdding] = useState<Meal>()
  const [planOpen, setPlanOpen] = useState(false)
  const [addTab, setAddTab] = useState<AddTab>('search')
  const [ready, setReady] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 0)
    return () => window.clearTimeout(timer)
  }, [])

  // Opened from the quick-add sheet: go straight to the chosen method.
  useEffect(() => {
    const want = (location.state as { add?: AddTab } | null)?.add
    if (!want) return
    setAddTab(want)
    setAdding(mealForNow())
    navigate('.', { replace: true, state: null })
  }, [location.state, navigate])

  const targets = dayTargets(state, date)
  const entries = useMemo(() => state.foodLog.filter((f) => f.date === date), [state.foodLog, date])
  const totals = sumFoods(entries)
  const water = state.water.filter((w) => w.date === date).reduce((s, w) => s + w.ml, 0)
  const burned = state.logs.filter((l) => localDate(new Date(l.completedAt)) === date).reduce((s, l) => s + l.calories, 0)
  const isToday = date === today()
  const label = isToday ? t('Today') : date === addDays(today(), -1) ? t('Yesterday') : parseLocal(date).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })

  const frequent = useMemo<FrequentFood[]>(() => {
    const map = new Map<string, { entry: FoodEntry; count: number; last: string }>()
    for (const f of state.foodLog) {
      const cur = map.get(f.name)
      if (cur) {
        cur.count += 1
        if (f.createdAt > cur.last) { cur.last = f.createdAt; cur.entry = f }
      } else {
        map.set(f.name, { entry: f, count: 1, last: f.createdAt })
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)).slice(0, 6)
  }, [state.foodLog])

  const remove = (id: string) => {
    const entry = state.foodLog.find((f) => f.id === id)
    update((s) => ({ ...s, foodLog: s.foodLog.filter((f) => f.id !== id), deleted: [...s.deleted, id] }))
    // Undo restores it under a new id, so the deletion that may already have synced stays valid.
    if (entry) notify('Entry removed', { label: 'Undo', run: () => update((s) => ({ ...s, foodLog: [...s.foodLog, { ...entry, id: uid() }] })) })
  }
  const addWater = (ml: number) => update((s) => ({ ...s, water: [...s.water, { id: uid(), date, ml }] }))
  const undoWater = () => {
    const last = [...state.water].reverse().find((w) => w.date === date)
    if (last) update((s) => ({ ...s, water: s.water.filter((w) => w.id !== last.id), deleted: [...s.deleted, last.id] }))
  }
  const saveMeal = (meal: Meal, items: FoodEntry[]) => {
    const name = prompt(t('Name this meal so you can log it again in one tap:'), `${t(MEALS.find((m) => m.key === meal)!.label)} · ${items.map((i) => i.name).slice(0, 2).join(', ')}`.slice(0, 60))
    if (!name?.trim()) return
    update((s) => ({ ...s, savedMeals: [{ id: uid(), name: name.trim().slice(0, 60), items: items.map(({ name, grams, kcal, protein, carbs, fat }) => ({ name, grams, kcal, protein, carbs, fat })), createdAt: new Date().toISOString() }, ...s.savedMeals].slice(0, 50) }), t('Saved to My meals'))
    track('meal_saved')
  }
  const addEntries = (items: Omit<FoodEntry, 'id' | 'date' | 'meal' | 'createdAt'>[], meal: Meal) => {
    const now = new Date().toISOString()
    const added = items.map((i) => ({ ...i, id: uid(), date, meal, createdAt: now }))
    const ids = new Set<string>(added.map((a) => a.id))
    update((s) => ({ ...s, foodLog: [...s.foodLog, ...added] }))
    notify(t('Logged'), {
      label: t('Undo'),
      run: () => update((s) => ({ ...s, foodLog: s.foodLog.filter((f) => !ids.has(f.id)), deleted: [...s.deleted, ...added.map((a) => a.id)] })),
    })
    track('food_logged')
    setAdding(undefined)
  }
  const copyMeal = (meal: Meal, items: FoodEntry[]) => addEntries(items.map(({ name, grams, kcal, protein, carbs, fat, source }) => ({ name, grams, kcal, protein, carbs, fat, source })), meal)
  const copyYesterday = () => {
    if (entries.length > 0) return
    if (!state.foodLog.some((f) => f.date === addDays(date, -1))) return
    if (!confirm(t('Copy all meals from yesterday?'))) return
    const previous = state.foodLog.filter((f) => f.date === addDays(date, -1))
    update((s) => ({ ...s, foodLog: [...s.foodLog, ...previous.map((f) => ({ ...f, id: uid(), date, createdAt: new Date().toISOString() }))] }), t('Meals copied'))
  }
  const quickAdd = (f: FoodEntry) => addEntries([{ name: f.name, grams: f.grams, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, source: f.source }], mealForNow())
  const scanAvailable = canScan()
  const yesterdayDate = addDays(date, -1)
  const hasYesterday = state.foodLog.some((f) => f.date === yesterdayDate)

  return (
    <section className="fv-page">
      <PageHeader eyebrow={t('Nutrition')} title={t('Food log')} subtitle={t('Hit your protein, stay near your calories, and the rest follows.')}
        action={<div className="date-nav">
          <button type="button" className="icon-button" aria-label={t('Previous day')} onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
          <button type="button" className="date-label" onClick={() => setDate(today())}>{label}</button>
          <button type="button" className="icon-button" aria-label={t('Next day')} disabled={isToday} onClick={() => setDate(addDays(date, 1))}><ChevronRight /></button>
        </div>} />

      {!ready ? <FoodSkeleton /> : (
        <>
          <FoodHero profile={state.profile} targets={targets} totals={totals} burned={burned} empty={entries.length === 0} />

          <FastLog
            onOpen={(tab) => { setAddTab(tab); setAdding(mealForNow()) }}
            canScan={scanAvailable}
            frequent={frequent}
            onQuickAdd={quickAdd}
            canCopyYesterday={hasYesterday}
            copyDisabled={entries.length > 0}
            onCopyYesterday={copyYesterday}
          />

          <button type="button" className="fv-btn fv-btn-soft" onClick={() => (isPro ? setPlanOpen(true) : showUpgrade(t('Meal plans and shopping lists are part of Pro.')))}><CalendarDays size={16} aria-hidden="true" />{t('Meal plan')}{!isPro && <span className="pro-badge small" aria-hidden="true"><Sparkles size={10} />PRO</span>}</button>
          {planOpen && isPro && <MealPlanSheet targets={{ kcal: targets.kcal, protein: targets.protein }} onLog={(items, meal) => addEntries(items, meal)} onClose={() => setPlanOpen(false)} />}

          {entries.length === 0 && <DayGhost />}

          {syncStatus === 'error' && (
            <div className="fv-alert" role="alert">
              <AlertTriangle size={20} aria-hidden="true" />
              <div>
                <strong>{t('Sync paused')}</strong>
                <span>{t('Your food log is saved on this device. Try syncing again in a moment.')}</span>
              </div>
              <button type="button" className="fv-btn fv-btn-soft" onClick={() => void syncNow()}><RefreshCw size={16} aria-hidden="true" />{t('Retry sync')}</button>
            </div>
          )}

          {targets.warnings.map((w) => <p key={w.text} className="form-note warn">{t(w.text, w.params)}</p>)}

          <WaterCard water={water} targetMl={state.preferences.waterTargetMl} onAdd={addWater} onUndo={undoWater} />

          {MEALS.map((m) => {
            const items = entries.filter((e) => e.meal === m.key)
            const yesterday = items.length ? [] : state.foodLog.filter((f) => f.date === yesterdayDate && f.meal === m.key)
            return (
              <MealCard
                key={m.key}
                meal={m.key}
                label={t(m.label)}
                items={items}
                yesterday={yesterday}
                onAdd={setAdding}
                onRemove={remove}
                onEdit={(f) => { setEditing(f); setPortion('100') }}
                onSaveMeal={saveMeal}
                onCopyYesterday={copyMeal}
              />
            )
          })}
        </>
      )}

      {editing && (
        <Modal title={t('Edit portion')} onClose={() => setEditing(undefined)}>
          <p>{editing.name}</p>
          <form className="form fv-portion-form" onSubmit={(e) => {
            e.preventDefault()
            const factor = Number(portion) / 100
            if (!(factor > 0 && factor <= 10)) return
            update((s) => ({ ...s, foodLog: s.foodLog.map((f) => f.id === editing.id ? { ...f, grams: f.grams === undefined ? undefined : Math.round(f.grams * factor * 10) / 10, kcal: Math.round(f.kcal * factor), protein: Math.round(f.protein * factor * 10) / 10, carbs: Math.round(f.carbs * factor * 10) / 10, fat: Math.round(f.fat * factor * 10) / 10 } : f) }))
            setEditing(undefined)
          }}>
            <label>{t('Percent of original portion')}<input type="number" min={1} max={1000} step="1" required value={portion} onChange={(e) => setPortion(e.target.value)} /></label>
            <p className="fv-portion-preview" aria-live="polite">{t('{n} kcal', { n: Math.round((editing.kcal * (Number(portion) || 0)) / 100) })}</p>
            <button className="primary-button">{t('Save')}</button>
          </form>
        </Modal>
      )}
      {adding && <AddFood meal={adding} initialTab={addTab} onClose={() => { setAdding(undefined); setAddTab('search') }} onAdd={addEntries} />}
    </section>
  )
}
