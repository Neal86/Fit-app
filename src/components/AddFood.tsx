import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, RefreshCw, ScanBarcode, Search, Sparkles, X } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { useI18n } from '../i18n'
import { AiQuota } from './AiQuota'
import { isQuotaError } from '../lib/pro'
import { Modal, Segmented } from './ui'
import { searchFoods } from '../lib/foods'
import { macroKcal, round1, scaleFood } from '../lib/nutrition'
import { api, type AiFoodItem, type ApiError, type BarcodeProduct } from '../lib/api'
import { canScan, nativeScanAvailable, scanNative, startWebScan } from '../lib/barcode'
import { nativeSuccessFeedback } from '../native'
import type { CustomFood, FoodEntry, Meal } from '../types'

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
      <div className="add-food-head">
        <select aria-label={t('Meal')} value={targetMeal} onChange={(e) => setTargetMeal(e.target.value as Meal)}>
          <option value="breakfast">{t('Breakfast')}</option><option value="lunch">{t('Lunch')}</option><option value="dinner">{t('Dinner')}</option><option value="snack">{t('Snack')}</option>
        </select>
        <Segmented label={t('Add method')} value={tab} onChange={setTab} options={[
          { value: 'search', label: t('Search') }, { value: 'ai', label: t('Describe') }, { value: 'photo', label: t('Photo') }, { value: 'barcode', label: t('Barcode') }, { value: 'manual', label: t('Manual') },
        ]} />
      </div>
      {tab === 'search' && <SearchTab custom={state.customFoods} recent={state.foodLog} onAdd={add} />}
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

function SearchTab({ custom, recent, onAdd }: { custom: CustomFood[]; recent: FoodEntry[]; onAdd: (i: NewItem[]) => void }) {
  const { t, ts, lang } = useI18n()
  const fname = (f: CustomFood) => (lang === 'zh' && f.zh ? f.zh : f.name)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<CustomFood>()
  const [servings, setServings] = useState(1)
  const results = useMemo(() => searchFoods(q, custom), [q, custom])
  const recents = useMemo(() => {
    const seen = new Set<string>()
    return [...recent].reverse().filter((f) => (seen.has(f.name) ? false : (seen.add(f.name), true))).slice(0, 8)
  }, [recent])

  if (selected) {
    const s = servings
    return (
      <div className="food-detail">
        <h3>{fname(selected)}</h3>
        <p className="muted">{ts(selected.servingLabel)} · {selected.kcal} kcal · P {selected.protein} · C {selected.carbs} · F {selected.fat}</p>
        <label className="inline-field">{t('Servings')}<input type="number" min={0.25} step={0.25} value={servings} onChange={(e) => setServings(Number(e.target.value))} /></label>
        <p><strong>{Math.round(selected.kcal * s)} kcal</strong> · P {round1(selected.protein * s)} g · C {round1(selected.carbs * s)} g · F {round1(selected.fat * s)} g</p>
        <div className="modal-actions">
          <button className="secondary-button" onClick={() => setSelected(undefined)}>{t('Back')}</button>
          <button className="primary-button" disabled={!(s > 0)} onClick={() => onAdd([{ name: s === 1 ? fname(selected) : `${fname(selected)} ×${s}`, grams: selected.servingGrams ? selected.servingGrams * s : undefined, kcal: Math.round(selected.kcal * s), protein: round1(selected.protein * s), carbs: round1(selected.carbs * s), fat: round1(selected.fat * s), source: 'library' }])}>{t('Add')}</button>
        </div>
      </div>
    )
  }
  return (
    <div>
      <div className="toolbar"><Search size={18} /><input autoFocus aria-label={t('Search foods')} placeholder={t('Search chicken, rice, banana…')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!q && recents.length > 0 && <>
        <h4 className="list-heading">{t('Recent')}</h4>
        <ul className="pick-list">{recents.map((f) => <li key={f.id}><button onClick={() => onAdd([{ name: f.name, grams: f.grams, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, source: f.source }])}><span>{f.name}</span><small>{f.kcal} kcal</small><b>+</b></button></li>)}</ul>
        <h4 className="list-heading">{t('Foods')}</h4>
      </>}
      <ul className="pick-list">{results.map((f) => <li key={f.id}><button onClick={() => { setSelected(f); setServings(1) }}><span>{fname(f)}<small>{ts(f.servingLabel)}</small></span><small>{f.kcal} kcal</small><b>›</b></button></li>)}</ul>
      {!results.length && <p className="muted">{t('No match. Try Describe for an AI estimate, or Manual.')}</p>}
    </div>
  )
}

function EstimateList({ items, onAdd, source }: { items: AiFoodItem[]; onAdd: (i: NewItem[]) => void; source: 'ai' | 'photo' }) {
  const { t } = useI18n()
  const [rows, setRows] = useState(items.map((i) => ({ ...i, on: true })))
  useEffect(() => setRows(items.map((i) => ({ ...i, on: true }))), [items])
  const chosen = rows.filter((r) => r.on)
  const set = (i: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="estimate-list">
      {rows.map((r, i) => (
        <div key={i} className={`estimate-row${r.on ? '' : ' off'}`}>
          <input type="checkbox" aria-label={t('Include {name}', { name: r.name })} checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} />
          <input className="name" aria-label={t('Food name')} value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
          <label>kcal<input type="number" min={0} value={r.kcal} onChange={(e) => set(i, { kcal: Number(e.target.value) })} /></label>
          <label>P<input type="number" min={0} value={r.protein} onChange={(e) => set(i, { protein: Number(e.target.value) })} /></label>
          <label>C<input type="number" min={0} value={r.carbs} onChange={(e) => set(i, { carbs: Number(e.target.value) })} /></label>
          <label>F<input type="number" min={0} value={r.fat} onChange={(e) => set(i, { fat: Number(e.target.value) })} /></label>
        </div>
      ))}
      <p className="form-note">{t('AI estimates can be off by 20% or more, especially for oils and sauces. Adjust if you know better.')}</p>
      <div className="modal-actions"><button className="primary-button" disabled={!chosen.length} onClick={() => onAdd(chosen.map(({ on: _on, ...r }) => ({ ...r, name: r.name.slice(0, 80), source })))}>{t(chosen.length === 1 ? 'Add 1 item' : 'Add {n} items', { n: chosen.length })}</button></div>
    </div>
  )
}

function AiTab({ token, onAdd }: { token: string; onAdd: (i: NewItem[]) => void }) {
  const { t, lang } = useI18n()
  const { showUpgrade, refreshAccount } = useStore()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState<AiFoodItem[]>()
  const run = async () => {
    setBusy(true); setError(''); setItems(undefined)
    try { const res = await api.aiFood(token, { text: text.trim(), lang }); if (!res.items.length) throw new Error('Nothing recognised. Try describing portions, e.g. "1 cup rice".'); setItems(res.items) }
    catch (err) { if (isQuotaError(err)) showUpgrade(t((err as Error).message)); else setError(t((err as Error).message)) } finally { setBusy(false); void refreshAccount() }
  }
  return (
    <div>
      <AiQuota />
      <textarea className="ai-input" rows={3} maxLength={500} placeholder={t('Describe what you ate, e.g. "a bowl of beef noodle soup and a can of coke" or "2 eggs, toast with butter"')} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="modal-actions"><button className="primary-button" disabled={busy || text.trim().length < 2} onClick={run}>{busy ? <><RefreshCw className="spin" size={16} />{t('Estimating…')}</> : <><Sparkles size={16} />{t('Estimate')}</>}</button></div>
      {error && <p className="form-note warn" role="alert">{error}</p>}
      {items && <EstimateList items={items} onAdd={onAdd} source="ai" />}
    </div>
  )
}

/** Downscale a photo to keep uploads small and fast. */
async function toJpegDataUrl(file: File, max = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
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
      <p className="form-note">{t('Photos are sent to the AI provider for analysis and are not stored by FitFlow.')}</p>
    </div>
  )
}

function BarcodeTab({ onAdd, autoStart, onSwitch }: { onAdd: (i: NewItem[]) => void; autoStart?: boolean; onSwitch: (tab: Tab) => void }) {
  const { t } = useI18n()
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
    setBusy(true); setError(''); setNotFound(false); setProduct(undefined)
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
      {notFound && (
        <div className="modal-actions start">
          <button className="secondary-button small" onClick={() => onSwitch('ai')}><Sparkles size={15} />{t('Describe it instead')}</button>
          <button className="secondary-button small" onClick={() => onSwitch('manual')}>{t('Enter from the label')}</button>
        </div>
      )}
      {product && portion && (
        <div className="food-detail">
          <h3>{product.name}{product.brand ? <small> · {product.brand}</small> : null}</h3>
          <p className="muted">{t('Per 100 g:')} {product.per100.kcal} kcal · P {product.per100.protein} · C {product.per100.carbs} · F {product.per100.fat}</p>
          <label className="inline-field">{t('Amount (g)')}<input type="number" min={1} value={grams} onChange={(e) => setGrams(Number(e.target.value))} /></label>
          <p><strong>{portion.kcal} kcal</strong> · P {portion.protein} g · C {portion.carbs} g · F {portion.fat} g</p>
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
