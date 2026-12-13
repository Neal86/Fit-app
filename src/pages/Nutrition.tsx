import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BookmarkPlus, ChevronLeft, ChevronRight, Copy, Droplets, Info, Plus, Trash2 } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { track } from '../lib/telemetry'
import { MacroBar, Modal, PageHeader, Ring, SectionTitle } from '../components/ui'
import { AddFood, type AddTab } from '../components/AddFood'
import { sumFoods } from '../lib/nutrition'
import { dayTargets } from '../lib/coach'
import { DayTypeChip } from '../components/CoachCards'
import { addDays, parseLocal, today } from '../lib/dates'
import type { FoodEntry, Meal } from '../types'

const MEALS: { key: Meal; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
]

export default function Nutrition() {
  const { state, update, notify } = useStore()
  const { t, locale, lang } = useI18n()
  const zh=lang==='zh'
  const [editing,setEditing]=useState<FoodEntry>()
  const [portion,setPortion]=useState('')
  const [date, setDate] = useState(today())
  const [adding, setAdding] = useState<Meal>()
  const [addTab, setAddTab] = useState<AddTab>('search')
  const location = useLocation()
  const navigate = useNavigate()
  // Opened from the quick-add sheet: go straight to the chosen method.
  useEffect(() => {
    const want = (location.state as { add?: AddTab } | null)?.add
    if (!want) return
    const h = new Date().getHours()
    setAddTab(want)
    setAdding(h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack')
    navigate('.', { replace: true, state: null })
  }, [location.state, navigate])
  const [showMath, setShowMath] = useState(false)
  const targets = dayTargets(state, date)
  const entries = useMemo(() => state.foodLog.filter((f) => f.date === date), [state.foodLog, date])
  const totals = sumFoods(entries)
  const water = state.water.filter((w) => w.date === date).reduce((s, w) => s + w.ml, 0)
  const isToday = date === today()
  const label = isToday ? t('Today') : date === addDays(today(), -1) ? t('Yesterday') : parseLocal(date).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })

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
    update((s) => ({ ...s, foodLog: [...s.foodLog, ...items.map((i) => ({ ...i, id: uid(), date, meal, createdAt: now }))] }), items.length === 1 ? t('{name} added', { name: items[0].name }) : t('{n} items added', { n: items.length }))
    track('food_logged')
    setAdding(undefined)
  }

  return (
    <section>
      <PageHeader eyebrow={t('Nutrition')} title={t('Food log')} subtitle={t('Hit your protein, stay near your calories, and the rest follows.')}
        action={<div className="date-nav">
          <button className="icon-button" aria-label={t('Previous day')} onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
          <button className="date-label" onClick={() => setDate(today())}>{label}</button>
          <button className="icon-button" aria-label={t('Next day')} disabled={isToday} onClick={() => setDate(addDays(date, 1))}><ChevronRight /></button>
        </div>} />

      <div className="food-fast-actions panel"><button className="primary-button" onClick={()=>{setAddTab('photo');setAdding(new Date().getHours()<10?'breakfast':new Date().getHours()<15?'lunch':new Date().getHours()<21?'dinner':'snack')}}>{zh?'拍照记餐':'Snap a meal'}</button><button className="secondary-button" onClick={()=>{setAddTab('search');setAdding(new Date().getHours()<10?'breakfast':new Date().getHours()<15?'lunch':new Date().getHours()<21?'dinner':'snack')}}>{zh?'快速搜索':'Quick search'}</button><button className="secondary-button" disabled={entries.length>0||!state.foodLog.some(f=>f.date===addDays(date,-1))} onClick={()=>{if(!confirm(zh?'复制昨天全部饮食？':'Copy all meals from yesterday?'))return;const previous=state.foodLog.filter(f=>f.date===addDays(date,-1));update(s=>({...s,foodLog:[...s.foodLog,...previous.map(f=>({...f,id:uid(),date,createdAt:new Date().toISOString()}))]}),zh?'已复制饮食':'Meals copied')}}>{zh?'复制昨天':'Copy yesterday'}</button></div>
      <div className="panel nutrition-top">
        <Ring value={totals.kcal} max={targets.kcal} label={t('kcal eaten')} sub={t('{n} left', { n: Math.max(0, targets.kcal - totals.kcal).toLocaleString() })} size={150} />
        <div className="macro-stack">
          <MacroBar label={t('Protein')} value={totals.protein} target={targets.protein} color="#3b82f6" />
          <MacroBar label={t('Carbs')} value={totals.carbs} target={targets.carbs} color="#f59e0b" />
          <MacroBar label={t('Fat')} value={totals.fat} target={targets.fat} color="#ec4899" />
          <DayTypeChip trainingDay={targets.trainingDay} cycleKcal={targets.cycleKcal} />
          <button className="link-button" onClick={() => setShowMath(!showMath)}><Info size={14} />{t('How targets are set')}</button>
          {showMath && <p className="form-note">{t('Resting rate (Mifflin–St Jeor) {bmr} kcal × activity = {tdee} kcal maintenance. Adjusted for your goal ({goal}){adj}: about {rate} kg/week. Protein is set from body weight; fat ≥25% of calories; carbs fill the rest.', {
            bmr: targets.bmr, tdee: targets.tdee, goal: t(state.profile.goal),
            adj: state.profile.calorieAdjustment ? t(' and a {n} kcal coach adjustment', { n: `${state.profile.calorieAdjustment > 0 ? '+' : ''}${state.profile.calorieAdjustment}` }) : '',
            rate: `${targets.weeklyChangeKg > 0 ? '+' : ''}${targets.weeklyChangeKg}`,
          })}{targets.cycleKcal ? ` ${t(targets.trainingDay ? 'Training day: {n} kcal more, mostly carbs, to fuel the session.' : 'Rest day: {n} kcal less, from carbs.', { n: Math.abs(targets.cycleKcal) })} ${t('Your weekly average stays at {base} kcal a day. Turn this off in Profile.', { base: targets.base })}` : ''}</p>}
        </div>
      </div>
      {targets.warnings.map((w) => <p key={w.text} className="form-note warn">{t(w.text, w.params)}</p>)}

      <div className="panel water-card">
        <Droplets />
        <div><strong>{(water / 1000).toFixed(2)} L</strong><small>{t('of {n} L water', { n: (state.preferences.waterTargetMl / 1000).toFixed(1) })}</small></div>
        <i className="goal-track"><b style={{ width: `${Math.min(100, (water / state.preferences.waterTargetMl) * 100)}%`, background: '#06b6d4' }} /></i>
        <div className="water-actions">
          <button className="secondary-button small" onClick={() => addWater(250)}>+250 ml</button>
          <button className="secondary-button small" onClick={() => addWater(500)}>+500 ml</button>
          {water > 0 && <button className="link-button" onClick={undoWater}>{t('Undo')}</button>}
        </div>
      </div>

      {MEALS.map((m) => {
        const items = entries.filter((e) => e.meal === m.key)
        const sum = sumFoods(items)
        const prevDay = addDays(date, -1)
        const yesterday = items.length ? [] : state.foodLog.filter((f) => f.date === prevDay && f.meal === m.key)
        return (
          <div className="panel meal-card" key={m.key}>
            <SectionTitle title={t(m.label)} subtitle={items.length ? t('{kcal} kcal · P {p} · C {c} · F {f}', { kcal: sum.kcal, p: Math.round(sum.protein), c: Math.round(sum.carbs), f: Math.round(sum.fat) }) : t('Nothing logged')} action={<div className="header-actions">{items.length > 0 && <button className="icon-button" aria-label={t('Save as a meal')} title={t('Save as a meal')} onClick={() => saveMeal(m.key, items)}><BookmarkPlus size={17} /></button>}<button className="secondary-button small" onClick={() => setAdding(m.key)}><Plus size={16} />{t('Add')}</button></div>} />
            {items.length > 0 && <ul className="food-list">
              {items.map((f) => (
                <li key={f.id}>
                  <span><button type="button" className="link-button food-edit" onClick={()=>{setEditing(f);setPortion('100')}}><strong>{f.name}</strong></button><small>{f.grams ? `${Math.round(f.grams)} g · ` : ''}P {Math.round(f.protein)} · C {Math.round(f.carbs)} · F {Math.round(f.fat)}{f.source === 'ai' || f.source === 'photo' ? ` · ${t('AI estimate')}` : ''}</small></span>
                  <b>{f.kcal}</b>
                  <button className="icon-button danger" aria-label={t('Remove {name}', { name: f.name })} onClick={() => remove(f.id)}><Trash2 /></button>
                </li>
              ))}
            </ul>}
            {yesterday.length > 0 && <button className="copy-meal" onClick={() => addEntries(yesterday.map(({ name, grams, kcal, protein, carbs, fat, source }) => ({ name, grams, kcal, protein, carbs, fat, source })), m.key)}>
              <Copy size={15} />{t('Copy from yesterday')} <small>{t('{n} items · {kcal} kcal', { n: yesterday.length, kcal: sumFoods(yesterday).kcal })}</small>
            </button>}
          </div>
        )
      })}

      {editing&&<Modal title={zh?'调整份量':'Edit portion'} onClose={()=>setEditing(undefined)}><p>{editing.name}</p><form className="form" onSubmit={e=>{e.preventDefault();const factor=Number(portion)/100;if(!(factor>0&&factor<=10))return;update(s=>({...s,foodLog:s.foodLog.map(f=>f.id===editing.id?{...f,grams:f.grams===undefined?undefined:Math.round(f.grams*factor*10)/10,kcal:Math.round(f.kcal*factor),protein:Math.round(f.protein*factor*10)/10,carbs:Math.round(f.carbs*factor*10)/10,fat:Math.round(f.fat*factor*10)/10}:f)}));setEditing(undefined)}}><label>{zh?'原份量百分比':'Percent of original portion'}<input type="number" min={1} max={1000} step="1" required value={portion} onChange={e=>setPortion(e.target.value)}/></label><p>{Math.round(editing.kcal*Number(portion)/100)} kcal</p><button className="primary-button">{t('Save')}</button></form></Modal>}
      {adding && <AddFood meal={adding} initialTab={addTab} onClose={() => { setAdding(undefined); setAddTab('search') }} onAdd={addEntries} />}
    </section>
  )
}
