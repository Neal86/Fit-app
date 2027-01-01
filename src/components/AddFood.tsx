import { confirmAiRequest } from '../lib/aiConsent'
import { ES_FOODS } from '../i18n/es'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Camera, Mic, MicOff, PackagePlus, RefreshCw, ScanBarcode, Search, Sparkles, Users, UtensilsCrossed, X } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { AiQuota } from './AiQuota'
import { isQuotaError } from '../lib/pro'
import { Modal, Segmented } from './ui'
import { searchFoods } from '../lib/foods'
import { FOOD_DB_SOURCE, loadFoodDb, loadFoodNames, searchFoodDb } from '../lib/foodDb'
import { macroKcal, round1, scaleFood } from '../lib/nutrition'
import { api, type AiFoodItem, type ApiError, type BarcodeProduct, type LabelReading } from '../lib/api'
import { canScan, nativeScanAvailable, scanNative, startWebScan } from '../lib/barcode'
import { nativeSuccessFeedback } from '../native'
import { track } from '../lib/telemetry'
import type { CustomFood, FoodEntry, Meal, SavedMeal } from '../types'
import { toJpegDataUrl } from '../lib/photo'
import { LabelPhotoButton } from './nutrition/LabelPhotoButton'
import './nutrition/label-photo.css'

type NewItem = Omit<FoodEntry, 'id' | 'date' | 'meal' | 'createdAt'>
type Tab = 'search' | 'ai' | 'photo' | 'barcode' | 'manual'

export type AddTab = 'search' | 'ai' | 'photo' | 'barcode' | 'manual'

export function AddFood({ meal, onClose, onAdd, initialTab = 'search' }: { meal: Meal; onClose: () => void; onAdd: (items: NewItem[], meal: Meal) => void; initialTab?: AddTab }) {
  const { state, session, ai } = useStore()
  const { t } = useI18n()
  const [tab, setTab] = useState<Tab>(initialTab)
  const [targetMeal, setTargetMeal] = useState<Meal>(meal)
  const add = (items: NewItem[]) => onAdd(items, targetMeal)
  const aiReady = !!session && ai.enabled

  return (
    <Modal title={t('Add food')} onClose={onClose} wide>
      <div className="add-food-head fv-add-head">
        <select aria-label={t('Meal')} value={targetMeal} onChange={(e) => setTargetMeal(e.target.value as Meal)}>
          <option value="breakfast">{t('Breakfast')}</option><option value="lunch">{t('Lunch')}</option><option value="dinner">{t('Dinner')}</option><option value="snack">{t('Snack')}</option>
        </select>
        <Segmented label={t('Add method')} value={tab} onChange={setTab} options={[
          { value: 'search', label: t('Search') }, { value: 'ai', label: t('Describe') }, { value: 'photo', label: t('Photo') }, { value: 'barcode', label: t('Barcode') }, { value: 'manual', label: t('Manual') },
        ]} />
      </div>
      {tab === 'search' && <SearchTab custom={state.customFoods} recent={state.foodLog} saved={state.savedMeals} onAdd={add} />}
      {tab === 'ai' && (aiReady ? <AiTab token={session!.token} onAdd={add} /> : <AiNotice signedIn={!!session} />)}
      {tab === 'photo' && (aiReady && ai.vision ? <PhotoTab token={session!.token} onAdd={add} /> : <AiNotice signedIn={!!session} vision />)}
      {tab === 'barcode' && <BarcodeTab onAdd={add} autoStart={initialTab === 'barcode'} onSwitch={setTab} />}
      {tab === 'manual' && <ManualTab onAdd={add} />}
    </Modal>
  )
}

function AiNotice({ signedIn, vision }: { signedIn: boolean; vision?: boolean }) {
  const { t } = useI18n()
  return <p className="form-note">{t(!signedIn ? 'Sign in from Profile to use AI food estimates.' : vision ? 'Photo recognition is not enabled on this server.' : 'The AI coach is not configured on this server yet.')} {t('You can still search, scan a barcode, or enter food manually.')}</p>
}

function MacroPreview({ kcal, protein, carbs, fat }: { kcal: number; protein: number; carbs: number; fat: number }) {
  const { t } = useI18n()
  return (
    <div className="fv-preview" aria-live="polite" aria-atomic="true">
      <div className="fv-preview-kcal">
        <small>{t('Calories')}</small>
        <strong>{Math.round(kcal).toLocaleString()}<span>kcal</span></strong>
      </div>
      <div className="fv-preview-macros">
        <div className="fv-preview-macro protein"><i aria-hidden="true" /><span>{t('Protein')}</span><strong>{round1(protein)} g</strong></div>
        <div className="fv-preview-macro carbs"><i aria-hidden="true" /><span>{t('Carbs')}</span><strong>{round1(carbs)} g</strong></div>
        <div className="fv-preview-macro fat"><i aria-hidden="true" /><span>{t('Fat')}</span><strong>{round1(fat)} g</strong></div>
      </div>
    </div>
  )
}

function SearchTab({ custom, recent, saved, onAdd }: { custom: CustomFood[]; recent: FoodEntry[]; saved: SavedMeal[]; onAdd: (i: NewItem[]) => void }) {
  const { t, ts, lang } = useI18n()
  const { update } = useStore()
  const zh = lang === 'zh'
  const fname = (f: CustomFood) => (zh && f.zh ? f.zh : lang === 'es' ? ES_FOODS[f.id] ?? f.name : f.name)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<CustomFood>()
  const [servings, setServings] = useState(1)
  const [batch, setBatch] = useState(false)
  const [queue, setQueue] = useState<NewItem[]>([])
  const servingsId = useId()
  const submit = (items: NewItem[]) => { if (batch) { setQueue((x) => [...x, ...items]); setSelected(undefined); setQ('') } else onAdd(items) }
  const results = useMemo(() => searchFoods(q, custom), [q, custom])
  // Past the built-in library: the USDA database (fetched once, on the first real search).
  const term = q.trim()
  const [more, setMore] = useState<{ term: string; foods: CustomFood[]; failed?: boolean }>()
  useEffect(() => {
    if (term.length < 2) return
    let live = true
    const timer = setTimeout(() => {
      Promise.all([loadFoodDb(), loadFoodNames(lang)])
        .then(([db, names]) => { if (live) setMore({ term, foods: searchFoodDb(db, term, 25, names) }) })
        .catch(() => { if (live) setMore({ term, foods: [], failed: true }) })
    }, 180)
    return () => { live = false; clearTimeout(timer) }
  }, [term, lang])
  const moreFoods = term.length >= 2 && more?.term === term ? more.foods : []
  const moreLoading = term.length >= 2 && more?.term !== term
  const moreFailed = term.length >= 2 && more?.term === term && !!more.failed
  // Recent and frequent foods first: ranked by how often you log them, then by recency.
  const frequent = useMemo(() => {
    const map = new Map<string, { entry: FoodEntry; count: number; last: string }>()
    for (const f of recent) {
      const cur = map.get(f.name)
      if (cur) {
        cur.count += 1
        if (f.createdAt > cur.last) { cur.last = f.createdAt; cur.entry = f }
      } else {
        map.set(f.name, { entry: f, count: 1, last: f.createdAt })
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last)).slice(0, 8)
  }, [recent])
  const query = q.trim().toLowerCase()
  const recentMatches = useMemo(() => query ? frequent.filter((f) => f.entry.name.toLowerCase().includes(query)) : [], [frequent, query])
  const stepServings = (delta: number) => {
    const base = Number.isFinite(servings) && servings > 0 ? servings : 1
    setServings(Math.round(Math.max(0.25, Math.min(99, base + delta)) * 100) / 100)
  }
  const recentRow = ({ entry: f, count }: { entry: FoodEntry; count: number }) => (
    <li key={f.name}>
      <button type="button" onClick={() => submit([{ name: f.name, grams: f.grams, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, source: f.source }])}>
        <span>{f.name}{count > 1 ? <small>{t('logged {n} times', { n: count })}</small> : null}</span>
        <small>{f.kcal} kcal</small><b>+</b>
      </button>
    </li>
  )

  if (selected) {
    const s = Number.isFinite(servings) && servings > 0 ? servings : 0
    const scaled = { kcal: Math.round(selected.kcal * s), protein: round1(selected.protein * s), carbs: round1(selected.carbs * s), fat: round1(selected.fat * s) }
    return (
      <div className="food-detail fv-food-detail">
        <div>
          <h3>{fname(selected)}</h3>
          <p className="muted">{ts(selected.servingLabel)} · {t('Per serving')}: {selected.kcal} kcal · P {selected.protein} · C {selected.carbs} · F {selected.fat}</p>
        </div>
        <div className="fv-stepper-row">
          <label htmlFor={servingsId}>{t('Servings')}</label>
          <div className="fv-stepper">
            <button type="button" className="fv-step" aria-label={t('Decrease servings')} disabled={s <= 0.25} onClick={() => stepServings(-0.25)}>−</button>
            <input id={servingsId} type="number" inputMode="decimal" min={0.25} step={0.25} value={servings || ''} onChange={(e) => setServings(e.target.value === '' ? 0 : Number(e.target.value))} />
            <button type="button" className="fv-step" aria-label={t('Increase servings')} onClick={() => stepServings(0.25)}>+</button>
          </div>
        </div>
        <MacroPreview kcal={scaled.kcal} protein={scaled.protein} carbs={scaled.carbs} fat={scaled.fat} />
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={() => setSelected(undefined)}>{t('Back')}</button>
          <button type="button" className="primary-button" disabled={!(s > 0)} onClick={() => submit([{ name: s === 1 ? fname(selected) : `${fname(selected)} ×${s}`, grams: selected.servingGrams ? selected.servingGrams * s : undefined, kcal: scaled.kcal, protein: scaled.protein, carbs: scaled.carbs, fat: scaled.fat, source: 'library' }])}>{t('Add')}</button>
        </div>
      </div>
    )
  }
  return (
    <div className="fv-search-tab">
      <div className="fv-search-sticky">
        <div className="toolbar fv-search-bar">
          <Search size={18} aria-hidden="true" />
          <input autoFocus aria-label={t('Search foods')} placeholder={t('Search chicken, rice, banana…')} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button type="button" className="fv-search-clear" aria-label={t('Clear search')} onClick={() => setQ('')}><X size={16} aria-hidden="true" /></button>}
        </div>
      </div>
      <div className="batch-food-actions fv-batch">
        <label><input type="checkbox" checked={batch} disabled={queue.length > 0} onChange={(e) => setBatch(e.target.checked)} />{t('Add multiple foods')}</label>
        {queue.length > 0 && <>
          <ul>{queue.map((item, i) => <li key={i}><span>{item.name} · {item.kcal} kcal</span><button type="button" className="icon-button" aria-label={t('Remove {name}', { name: item.name })} onClick={() => setQueue((x) => x.filter((_, j) => i !== j))}><X size={14} /></button></li>)}</ul>
          <button type="button" className="primary-button wide" onClick={() => onAdd(queue)}>{t('Log selected foods')} · {queue.length}</button>
        </>}
      </div>
      {!q && saved.length > 0 && <>
        <h4 className="list-heading">{t('My meals')}</h4>
        <ul className="pick-list saved-meals">{saved.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => submit(m.items.map((i) => ({ ...i, source: 'library' as const })))}><span><UtensilsCrossed size={14} aria-hidden="true" /> {m.name}<small>{t('{n} items', { n: m.items.length })}</small></span><small>{Math.round(m.items.reduce((s, i) => s + i.kcal, 0))} kcal</small><b>+</b></button>
            <button type="button" className="icon-button" aria-label={t('Delete {name}', { name: m.name })} onClick={() => { if (confirm(t('Delete the saved meal "{name}"?', { name: m.name }))) update((s) => ({ ...s, savedMeals: s.savedMeals.filter((x) => x.id !== m.id), deleted: [...s.deleted, m.id] })) }}><X size={14} /></button>
          </li>
        ))}</ul>
      </>}
      {!q && frequent.length > 0 && <>
        <h4 className="list-heading">{t('Recent')}</h4>
        <ul className="pick-list fv-frequent">{frequent.map(recentRow)}</ul>
      </>}
      {query && recentMatches.length > 0 && <>
        <h4 className="list-heading">{t('Recent matches')}</h4>
        <ul className="pick-list fv-frequent">{recentMatches.map(recentRow)}</ul>
      </>}
      <h4 className="list-heading">{t('Foods')}</h4>
      <ul className="pick-list">{results.map((f) => <li key={f.id}><button type="button" onClick={() => { setSelected(f); setServings(1) }}><span>{fname(f)}<small>{ts(f.servingLabel)}</small></span><small>{f.kcal} kcal</small><b>›</b></button></li>)}</ul>
      {term.length >= 2 && (moreLoading || moreFoods.length > 0 || moreFailed) && <>
        <h4 className="list-heading fv-more-heading">{t('More foods')} <small className="muted">{FOOD_DB_SOURCE}</small></h4>
        {moreLoading && <p className="muted" aria-live="polite">{t('Searching more foods…')}</p>}
        {moreFailed && <p className="muted">{t('More foods are unavailable offline.')}</p>}
        {moreFoods.length > 0 && <ul className="pick-list fv-more-list">{moreFoods.map((f) => <li key={f.id}><button type="button" onClick={() => { setSelected(f); setServings(1) }}><span>{fname(f)}<small>{ts(f.servingLabel)}</small></span><small>{f.kcal} kcal</small><b aria-hidden="true">+</b></button></li>)}</ul>}
      </>}
      {!results.length && !recentMatches.length && !moreFoods.length && !moreLoading && <p className="muted">{t('No match. Try Describe for an AI estimate, or Manual.')}</p>}
      {!q && frequent.length === 0 && saved.length === 0 && <p className="form-note">{t('Frequent foods will appear here as you log meals.')}</p>}
    </div>
  )
}

type Row = AiFoodItem & { on: boolean; base: AiFoodItem }

function EstimateList({ items, onAdd, source }: { items: AiFoodItem[]; onAdd: (i: NewItem[]) => void; source: 'ai' | 'photo' }) {
  const { t } = useI18n()
  const init = (list: AiFoodItem[]): Row[] => list.map((i) => ({ ...i, on: true, base: i }))
  const [rows, setRows] = useState(() => init(items))
  useEffect(() => setRows(init(items)), [items])
  const chosen = rows.filter((r) => r.on)
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  // Changing the portion scales calories and macros from the original estimate.
  const setGrams = (i: number, grams: number) => {
    const r = rows[i]
    const f = r.base.grams ? grams / r.base.grams : 1
    set(i, { grams, kcal: Math.round(r.base.kcal * f), protein: round1(r.base.protein * f), carbs: round1(r.base.carbs * f), fat: round1(r.base.fat * f) })
  }
  const total = chosen.reduce((s, r) => s + r.kcal, 0)
  const unsure = rows.some((r) => r.confidence === 'low')
  return (
    <div className="estimate-list">
      {rows.map((r, i) => (
        <div key={i} className={`estimate-row${r.on ? '' : ' off'}`}>
          <input type="checkbox" aria-label={t('Include {name}', { name: r.name })} checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} />
          <div className="estimate-name">
            <input className="name" aria-label={t('Food name')} value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
            <span className="estimate-meta">
              {r.confidence && <em className={`conf ${r.confidence}`}>{t(r.confidence === 'high' ? 'Sure' : r.confidence === 'medium' ? 'Likely' : 'Check this')}</em>}
              {r.note && <small>{r.note}</small>}
            </span>
          </div>
          {r.base.grams ? <label>g<input type="number" min={1} value={r.grams ?? ''} onChange={(e) => setGrams(i, Math.max(1, Number(e.target.value)))} /></label> : <span />}
          <label>kcal<input type="number" min={0} value={r.kcal} onChange={(e) => set(i, { kcal: Number(e.target.value) })} /></label>
          <label>P<input type="number" min={0} value={r.protein} onChange={(e) => set(i, { protein: Number(e.target.value) })} /></label>
          <label>C<input type="number" min={0} value={r.carbs} onChange={(e) => set(i, { carbs: Number(e.target.value) })} /></label>
          <label>F<input type="number" min={0} value={r.fat} onChange={(e) => set(i, { fat: Number(e.target.value) })} /></label>
        </div>
      ))}
      <p className="form-note">{unsure ? t('Items marked "Check this" are guesses. Fix the name or portion before adding.') : t('Change the grams and the numbers follow. Oils and sauces are the usual source of error.')}</p>
      <div className="modal-actions"><button className="primary-button" disabled={!chosen.length} onClick={() => onAdd(chosen.map(({ on: _on, base: _base, confidence: _c, note: _n, ...r }) => ({ ...r, name: r.name.slice(0, 80), source })))}>{t(chosen.length === 1 ? 'Add 1 item' : 'Add {n} items', { n: chosen.length })} · {total} kcal</button></div>
    </div>
  )
}

type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }

/** Browser speech-to-text, where available (Chrome, Edge, Safari). */
function useDictation(lang: string, onText: (text: string) => void) {
  const Ctor = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const rec = useRef<Recognition>(undefined)
  const start = () => {
    if (!Ctor) return
    if (listening) { rec.current?.stop(); return }
    const r = new Ctor()
    r.lang = lang === 'zh' ? 'zh-CN' : lang === 'es' ? 'es-ES' : 'en-US'
    r.interimResults = true
    r.continuous = false
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(''))
    r.onend = () => setListening(false)
    r.onerror = (e) => { setListening(false); setError(e.error === 'not-allowed' ? 'Microphone access was blocked.' : 'Could not hear that. Try again or type it.') }
    rec.current = r
    setError('')
    setListening(true)
    track('voice_used')
    r.start()
  }
  useEffect(() => () => rec.current?.stop(), [])
  return { supported: !!Ctor, listening, start, error }
}

function AiTab({ token, onAdd }: { token: string; onAdd: (i: NewItem[]) => void }) {
  const { t, lang } = useI18n()
  const { showUpgrade, refreshAccount } = useStore()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState<AiFoodItem[]>()
  const voice = useDictation(lang, setText)
  const run = async () => {
    if (!confirmAiRequest(lang, 'food')) return
    setBusy(true); setError(''); setItems(undefined)
    try { const res = await api.aiFood(token, { text: text.trim(), lang }); if (!res.items.length) throw new Error('Nothing recognised. Try describing portions, e.g. "1 cup rice".'); setItems(res.items) }
    catch (err) { if (isQuotaError(err)) showUpgrade(t((err as Error).message)); else setError(t((err as Error).message)) } finally { setBusy(false); void refreshAccount() }
  }
  return (
    <div>
      <AiQuota />
      <div className="ai-input-wrap">
        <textarea className="ai-input" rows={3} maxLength={500} placeholder={t('Describe what you ate, e.g. "a bowl of beef noodle soup and a can of coke" or "2 eggs, toast with butter"')} value={text} onChange={(e) => setText(e.target.value)} />
        {voice.supported && <button type="button" className={`mic-button${voice.listening ? ' on' : ''}`} onClick={voice.start} aria-label={t(voice.listening ? 'Stop dictation' : 'Say what you ate')}>{voice.listening ? <MicOff size={18} /> : <Mic size={18} />}</button>}
      </div>
      {voice.listening && <p className="form-note ok">{t('Listening… say what you ate and how much.')}</p>}
      {voice.error && <p className="form-note warn">{t(voice.error)}</p>}
      <div className="modal-actions"><button className="primary-button" disabled={busy || text.trim().length < 2} onClick={run}>{busy ? <><RefreshCw className="spin" size={16} />{t('Estimating…')}</> : <><Sparkles size={16} />{t('Estimate')}</>}</button></div>
      {error && <p className="form-note warn" role="alert">{error}</p>}
      {items && <EstimateList items={items} onAdd={onAdd} source="ai" />}
    </div>
  )
}

function PhotoTab({ token, onAdd }: { token: string; onAdd: (i: NewItem[]) => void }) {
  const { t, lang } = useI18n()
  const { showUpgrade, refreshAccount } = useStore()
  const [preview, setPreview] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState<AiFoodItem[]>()
  const pick = async (file?: File) => {
    if (!file) return
    if (!confirmAiRequest(lang, 'photo')) return
    setError(''); setItems(undefined)
    try {
      const image = await toJpegDataUrl(file)
      setPreview(image)
      setBusy(true)
      const res = await api.aiFood(token, { image, lang })
      if (!res.items.length) throw new Error("Couldn't recognise food in that photo.")
      setItems(res.items)
    } catch (err) { if (isQuotaError(err)) showUpgrade(t((err as Error).message)); else setError(t((err as Error).message || 'Could not read that image.')) } finally { setBusy(false); void refreshAccount() }
  }
  return (
    <div>
      <AiQuota />
      <label className="photo-drop">
        {preview ? <img src={preview} alt={t('Meal to analyse')} /> : <><Camera size={28} /><span>{t('Take or choose a photo of your meal')}</span></>}
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      {busy && <p className="muted"><RefreshCw className="spin" size={14} /> {t('Analysing photo…')}</p>}
      {error && <p className="form-note warn" role="alert">{error}</p>}
      {items && <EstimateList items={items} onAdd={onAdd} source="photo" />}
      <p className="form-note">{t('Photos are sent to the AI provider for analysis and are not stored by okifit.')}</p>
    </div>
  )
}

function BarcodeTab({ onAdd, autoStart, onSwitch }: { onAdd: (i: NewItem[]) => void; autoStart?: boolean; onSwitch: (tab: Tab) => void }) {
  const { t } = useI18n()
  const { session } = useStore()
  const [contributing, setContributing] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [product, setProduct] = useState<BarcodeProduct>()
  const [grams, setGrams] = useState(100)
  const [scanning, setScanning] = useState(false)
  const [starting, setStarting] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const stopRef = useRef<() => void>(undefined)
  const native = nativeScanAvailable()

  const lookup = async (value = code) => {
    const clean = value.replace(/\D/g, '')
    if (clean.length < 8) { setError(t('Enter the 8–14 digit number under the barcode.')); return }
    setBusy(true); setError(''); setNotFound(false); setProduct(undefined); setContributing(false)
    try { const res = await api.barcode(clean); setProduct(res.product); setGrams(res.product.servingGrams ?? 100) }
    catch (err) { setNotFound((err as ApiError).status === 404); setError(t((err as Error).message)) } finally { setBusy(false) }
  }

  const onCode = (value: string) => {
    void nativeSuccessFeedback()
    setScanning(false)
    setCode(value)
    void lookup(value)
  }

  const start = async () => {
    setError(''); setNotFound(false); setProduct(undefined)
    if (native) {
      try { const value = await scanNative(); if (value) onCode(value) } catch (err) { setError(t((err as Error).message)) }
      return
    }
    setScanning(true)
  }

  // Web scanning runs while the video element is on screen.
  useEffect(() => {
    if (!scanning || !videoRef.current) return
    let cancelled = false
    setStarting(true)
    startWebScan(videoRef.current, onCode)
      .then((stop) => { if (cancelled) stop(); else stopRef.current = stop })
      .catch((err: Error) => { setError(t(err.message)); setScanning(false) })
      .finally(() => setStarting(false))
    return () => { cancelled = true; stopRef.current?.(); stopRef.current = undefined }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning])

  // Opened from "Scan barcode" in quick add: go straight to the camera.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (autoStart && !autoStarted.current && canScan()) { autoStarted.current = true; void start() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart])

  const portion = product ? scaleFood(product.per100, grams) : undefined
  return (
    <div>
      {scanning && (
        <div className="scanner-wrap">
          <video ref={videoRef} className="scanner" muted playsInline autoPlay />
          <div className="scanner-guide" aria-hidden="true"><i /></div>
          <p className="scanner-hint">{starting ? t('Starting camera…') : t('Line up the barcode inside the frame')}</p>
          <button type="button" className="scanner-close" onClick={() => setScanning(false)} aria-label={t('Stop')}><X size={18} /></button>
        </div>
      )}
      {!scanning && canScan() && !product && (
        <button type="button" className="scan-cta" onClick={() => void start()} disabled={busy}>
          <ScanBarcode size={26} /><span><strong>{t('Scan a barcode')}</strong><small>{t('Point your camera at the barcode on the package')}</small></span>
        </button>
      )}
      <form className="barcode-form" onSubmit={(e) => { e.preventDefault(); void lookup() }}>
        <input inputMode="numeric" aria-label={t('Barcode number')} placeholder={t('Or type the barcode number')} value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="primary-button" disabled={busy}>{busy ? t('Looking up…') : t('Look up')}</button>
      </form>
      {error && <p className="form-note warn" role="alert">{error}</p>}
      {notFound && !contributing && (
        <div className="modal-actions start">
          {session && <button className="primary-button small" onClick={() => setContributing(true)}><PackagePlus size={15} />{t('Add it from the label')}</button>}
          <button className="secondary-button small" onClick={() => onSwitch('ai')}><Sparkles size={15} />{t('Describe it instead')}</button>
          {!session && <button className="secondary-button small" onClick={() => onSwitch('manual')}>{t('Enter from the label')}</button>}
        </div>
      )}
      {notFound && contributing && session && <ContributeForm token={session.token} code={code.replace(/\D/g, '')} onCancel={() => setContributing(false)} onDone={(p) => { setContributing(false); setNotFound(false); setError(''); setProduct(p); setGrams(p.servingGrams ?? 100) }} />}
      {product && portion && (
        <div className="food-detail">
          <h3>{product.name}{product.brand ? <small> · {product.brand}</small> : null}</h3>
          {product.community && <p className="community-tag"><Users size={13} />{t('Added by an okifit user from the label')}</p>}
          <p className="muted">{t('Per 100 g:')} {product.per100.kcal} kcal · P {product.per100.protein} · C {product.per100.carbs} · F {product.per100.fat}</p>
          <label className="inline-field">{t('Amount (g)')}<input type="number" min={1} value={grams} onChange={(e) => setGrams(Number(e.target.value))} /></label>
          <MacroPreview kcal={portion.kcal} protein={portion.protein} carbs={portion.carbs} fat={portion.fat} />
          <div className="modal-actions">
            <button className="secondary-button" onClick={() => { setProduct(undefined); setCode(''); void start() }}><ScanBarcode size={16} />{t('Scan another')}</button>
            <button className="primary-button" disabled={!(grams > 0)} onClick={() => onAdd([{ name: product.name, grams, ...portion, source: 'barcode' }])}>{t('Add')}</button>
          </div>
        </div>
      )}
      <p className="form-note">{t('Product data from Open Food Facts (open database, may contain errors).')}</p>
    </div>
  )
}

/** Type in a nutrition label once, so everyone who scans this barcode finds it. */
function ContributeForm({ token, code, onDone, onCancel }: { token: string; code: string; onDone: (p: BarcodeProduct) => void; onCancel: () => void }) {
  const { t } = useI18n()
  const [f, setF] = useState({ name: '', brand: '', servingGrams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 })
  const [read, setRead] = useState<LabelReading>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Math.max(0, Number(e.target.value)) })
  const implied = Math.round(macroKcal(f))
  const mismatch = f.kcal >= 20 && implied > 0 && Math.abs(implied - f.kcal) > Math.max(40, f.kcal * 0.35)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const res = await api.barcodeContribute(token, code, { name: f.name.trim(), brand: f.brand.trim() || undefined, servingGrams: f.servingGrams || undefined, per100: { kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat } })
      onDone(res.product)
    } catch (err) { setError(t((err as Error).message)) } finally { setBusy(false) }
  }
  return (
    <form className="form contribute-form" onSubmit={(e) => void submit(e)}>
      <p className="form-note span-2">{t('Copy the "per 100 g" column from the nutrition label. Everyone who scans this barcode after you will find it.')}</p>
      <LabelPhotoButton token={token} onRead={(l) => {
        setRead(l)
        setF((cur) => ({ ...cur, name: cur.name || l.name, brand: cur.brand || l.brand, servingGrams: l.servingGrams ?? cur.servingGrams, ...l.per100 }))
      }} />
      {read && <p className={`form-note label-read-note ${read.confidence === 'high' && !read.mismatch ? 'ok' : 'warn'}`} role="status">{t(read.confidence === 'high' && !read.mismatch ? 'Filled in from the photo. Check every number against the label.' : 'Some numbers were hard to read. Check them carefully.')}</p>}
      <label>{t('Product name')}<input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>{t('Brand (optional)')}<input maxLength={40} value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} /></label>
      <label>{t('Calories per 100 g')}<input type="number" min={0} max={900} required value={f.kcal || ''} onChange={num('kcal')} /></label>
      <label>{t('Serving size (g, optional)')}<input type="number" min={0} value={f.servingGrams || ''} onChange={num('servingGrams')} /></label>
      <label>{t('Protein (g)')}<input type="number" min={0} max={100} step=".1" value={f.protein || ''} onChange={num('protein')} /></label>
      <label>{t('Carbs (g)')}<input type="number" min={0} max={100} step=".1" value={f.carbs || ''} onChange={num('carbs')} /></label>
      <label>{t('Fat (g)')}<input type="number" min={0} max={100} step=".1" value={f.fat || ''} onChange={num('fat')} /></label>
      {mismatch && <p className="form-note warn span-2">{t('These macros add up to about {n} kcal. Double-check the label.', { n: implied })}</p>}
      {error && <p className="form-note warn span-2" role="alert">{error}</p>}
      <div className="modal-actions span-2"><button type="button" className="secondary-button" onClick={onCancel}>{t('Cancel')}</button><button className="primary-button" disabled={busy || !f.name.trim()}>{busy ? t('Saving…') : t('Save and use')}</button></div>
    </form>
  )
}

function ManualTab({ onAdd }: { onAdd: (i: NewItem[]) => void }) {
  const { update } = useStore()
  const { t } = useI18n()
  const [f, setF] = useState({ name: '', kcal: 0, protein: 0, carbs: 0, fat: 0 })
  const [save, setSave] = useState(false)
  const implied = Math.round(macroKcal(f))
  const mismatch = f.kcal > 0 && implied > 0 && Math.abs(implied - f.kcal) > Math.max(40, f.kcal * 0.25)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.name.trim() || f.kcal < 0) return
    if (save) update((s) => ({ ...s, customFoods: [{ id: uid(), servingLabel: t('1 serving'), ...f, name: f.name.trim() }, ...s.customFoods] }))
    onAdd([{ ...f, name: f.name.trim(), source: 'manual' }])
  }
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Math.max(0, Number(e.target.value)) })
  return (
    <form className="form" onSubmit={submit}>
      <label className="span-2">{t('Food')}<input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>{t('Calories (kcal)')}<input type="number" min={0} required value={f.kcal || ''} onChange={num('kcal')} /></label>
      <label>{t('Protein (g)')}<input type="number" min={0} step=".1" value={f.protein || ''} onChange={num('protein')} /></label>
      <label>{t('Carbs (g)')}<input type="number" min={0} step=".1" value={f.carbs || ''} onChange={num('carbs')} /></label>
      <label>{t('Fat (g)')}<input type="number" min={0} step=".1" value={f.fat || ''} onChange={num('fat')} /></label>
      {mismatch && <p className="form-note warn span-2">{t('These macros add up to about {n} kcal. Double-check the label.', { n: implied })}</p>}
      <label className="check-label span-2"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> {t('Save to my foods')}</label>
      <button className="primary-button wide">{t('Add')}</button>
    </form>
  )
}
