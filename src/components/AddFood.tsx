import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, RefreshCw, ScanBarcode, Search, Sparkles } from 'lucide-react'
import { useStore, uid } from '../storeContext'
import { Modal, Segmented } from './ui'
import { searchFoods } from '../lib/foods'
import { macroKcal, round1, scaleFood } from '../lib/nutrition'
import { api, type AiFoodItem, type BarcodeProduct } from '../lib/api'
import type { CustomFood, FoodEntry, Meal } from '../types'

type NewItem = Omit<FoodEntry, 'id' | 'date' | 'meal' | 'createdAt'>
type Tab = 'search' | 'ai' | 'photo' | 'barcode' | 'manual'

export function AddFood({ meal, onClose, onAdd }: { meal: Meal; onClose: () => void; onAdd: (items: NewItem[], meal: Meal) => void }) {
  const { state, session, ai } = useStore()
  const [tab, setTab] = useState<Tab>('search')
  const [targetMeal, setTargetMeal] = useState<Meal>(meal)
  const add = (items: NewItem[]) => onAdd(items, targetMeal)
  const aiReady = !!session && ai.enabled

  return (
    <Modal title="Add food" onClose={onClose} wide>
      <div className="add-food-head">
        <select aria-label="Meal" value={targetMeal} onChange={(e) => setTargetMeal(e.target.value as Meal)}>
          <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option>
        </select>
        <Segmented label="Add method" value={tab} onChange={setTab} options={[
          { value: 'search', label: 'Search' }, { value: 'ai', label: 'Describe' }, { value: 'photo', label: 'Photo' }, { value: 'barcode', label: 'Barcode' }, { value: 'manual', label: 'Manual' },
        ]} />
      </div>
      {tab === 'search' && <SearchTab custom={state.customFoods} recent={state.foodLog} onAdd={add} />}
      {tab === 'ai' && (aiReady ? <AiTab token={session!.token} onAdd={add} /> : <AiNotice signedIn={!!session} />)}
      {tab === 'photo' && (aiReady && ai.vision ? <PhotoTab token={session!.token} onAdd={add} /> : <AiNotice signedIn={!!session} vision />)}
      {tab === 'barcode' && <BarcodeTab onAdd={add} />}
      {tab === 'manual' && <ManualTab onAdd={add} />}
    </Modal>
  )
}

function AiNotice({ signedIn, vision }: { signedIn: boolean; vision?: boolean }) {
  return <p className="form-note">{!signedIn ? 'Sign in from Profile to use AI food estimates.' : vision ? 'Photo recognition is not enabled on this server.' : 'The AI coach is not configured on this server yet.'} You can still search, scan a barcode, or enter food manually.</p>
}

function SearchTab({ custom, recent, onAdd }: { custom: CustomFood[]; recent: FoodEntry[]; onAdd: (i: NewItem[]) => void }) {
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
        <h3>{selected.name}</h3>
        <p className="muted">{selected.servingLabel} · {selected.kcal} kcal · P {selected.protein} · C {selected.carbs} · F {selected.fat}</p>
        <label className="inline-field">Servings<input type="number" min={0.25} step={0.25} value={servings} onChange={(e) => setServings(Number(e.target.value))} /></label>
        <p><strong>{Math.round(selected.kcal * s)} kcal</strong> · P {round1(selected.protein * s)} g · C {round1(selected.carbs * s)} g · F {round1(selected.fat * s)} g</p>
        <div className="modal-actions">
          <button className="secondary-button" onClick={() => setSelected(undefined)}>Back</button>
          <button className="primary-button" disabled={!(s > 0)} onClick={() => onAdd([{ name: s === 1 ? selected.name : `${selected.name} ×${s}`, grams: selected.servingGrams ? selected.servingGrams * s : undefined, kcal: Math.round(selected.kcal * s), protein: round1(selected.protein * s), carbs: round1(selected.carbs * s), fat: round1(selected.fat * s), source: 'library' }])}>Add</button>
        </div>
      </div>
    )
  }
  return (
    <div>
      <div className="toolbar"><Search size={18} /><input autoFocus aria-label="Search foods" placeholder="Search chicken, rice, banana…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!q && recents.length > 0 && <>
        <h4 className="list-heading">Recent</h4>
        <ul className="pick-list">{recents.map((f) => <li key={f.id}><button onClick={() => onAdd([{ name: f.name, grams: f.grams, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, source: f.source }])}><span>{f.name}</span><small>{f.kcal} kcal</small><b>+</b></button></li>)}</ul>
        <h4 className="list-heading">Foods</h4>
      </>}
      <ul className="pick-list">{results.map((f) => <li key={f.id}><button onClick={() => { setSelected(f); setServings(1) }}><span>{f.name}<small>{f.servingLabel}</small></span><small>{f.kcal} kcal</small><b>›</b></button></li>)}</ul>
      {!results.length && <p className="muted">No match. Try Describe for an AI estimate, or Manual.</p>}
    </div>
  )
}

function EstimateList({ items, onAdd, source }: { items: AiFoodItem[]; onAdd: (i: NewItem[]) => void; source: 'ai' | 'photo' }) {
  const [rows, setRows] = useState(items.map((i) => ({ ...i, on: true })))
  useEffect(() => setRows(items.map((i) => ({ ...i, on: true }))), [items])
  const chosen = rows.filter((r) => r.on)
  const set = (i: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="estimate-list">
      {rows.map((r, i) => (
        <div key={i} className={`estimate-row${r.on ? '' : ' off'}`}>
          <input type="checkbox" aria-label={`Include ${r.name}`} checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} />
          <input className="name" aria-label="Food name" value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
          <label>kcal<input type="number" min={0} value={r.kcal} onChange={(e) => set(i, { kcal: Number(e.target.value) })} /></label>
          <label>P<input type="number" min={0} value={r.protein} onChange={(e) => set(i, { protein: Number(e.target.value) })} /></label>
          <label>C<input type="number" min={0} value={r.carbs} onChange={(e) => set(i, { carbs: Number(e.target.value) })} /></label>
          <label>F<input type="number" min={0} value={r.fat} onChange={(e) => set(i, { fat: Number(e.target.value) })} /></label>
        </div>
      ))}
      <p className="form-note">AI estimates can be off by 20% or more, especially for oils and sauces. Adjust if you know better.</p>
      <div className="modal-actions"><button className="primary-button" disabled={!chosen.length} onClick={() => onAdd(chosen.map(({ on: _on, ...r }) => ({ ...r, name: r.name.slice(0, 80), source })))}>Add {chosen.length} item{chosen.length === 1 ? '' : 's'}</button></div>
    </div>
  )
}

function AiTab({ token, onAdd }: { token: string; onAdd: (i: NewItem[]) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState<AiFoodItem[]>()
  const run = async () => {
    setBusy(true); setError(''); setItems(undefined)
    try { const res = await api.aiFood(token, { text: text.trim() }); if (!res.items.length) throw new Error('Nothing recognised. Try describing portions, e.g. "1 cup rice".'); setItems(res.items) }
    catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <div>
      <textarea className="ai-input" rows={3} maxLength={500} placeholder={'Describe what you ate, e.g. "a bowl of beef noodle soup and a can of coke" or "2 eggs, toast with butter"'} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="modal-actions"><button className="primary-button" disabled={busy || text.trim().length < 2} onClick={run}>{busy ? <><RefreshCw className="spin" size={16} />Estimating…</> : <><Sparkles size={16} />Estimate</>}</button></div>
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
      const res = await api.aiFood(token, { image })
      if (!res.items.length) throw new Error("Couldn't recognise food in that photo.")
      setItems(res.items)
    } catch (err) { setError((err as Error).message || 'Could not read that image.') } finally { setBusy(false) }
  }
  return (
    <div>
      <label className="photo-drop">
        {preview ? <img src={preview} alt="Meal to analyse" /> : <><Camera size={28} /><span>Take or choose a photo of your meal</span></>}
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      {busy && <p className="muted"><RefreshCw className="spin" size={14} /> Analysing photo…</p>}
      {error && <p className="form-note warn" role="alert">{error}</p>}
      {items && <EstimateList items={items} onAdd={onAdd} source="photo" />}
      <p className="form-note">Photos are sent to the AI provider for analysis and are not stored by FitFlow.</p>
    </div>
  )
}

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
const hasDetector = () => typeof window !== 'undefined' && 'BarcodeDetector' in window

function BarcodeTab({ onAdd }: { onAdd: (i: NewItem[]) => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [product, setProduct] = useState<BarcodeProduct>()
  const [grams, setGrams] = useState(100)
  const [scanning, setScanning] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  const lookup = async (value = code) => {
    const clean = value.replace(/\D/g, '')
    if (clean.length < 8) { setError('Enter the 8–14 digit number under the barcode.'); return }
    setBusy(true); setError(''); setProduct(undefined)
    try { const res = await api.barcode(clean); setProduct(res.product); setGrams(res.product.servingGrams ?? 100) }
    catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }

  useEffect(() => {
    if (!scanning) return
    let stream: MediaStream | undefined
    let stop = false
    const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector
    const detector = new Ctor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!videoRef.current) return
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        while (!stop) {
          const found = await detector.detect(videoRef.current).catch(() => [])
          if (found[0]?.rawValue) { setCode(found[0].rawValue); setScanning(false); void lookup(found[0].rawValue); break }
          await new Promise((r) => setTimeout(r, 250))
        }
      } catch { setError('Camera unavailable. Type the barcode number instead.'); setScanning(false) }
    })()
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning])

  const portion = product ? scaleFood(product.per100, grams) : undefined
  return (
    <div>
      {scanning && <video ref={videoRef} className="scanner" muted playsInline />}
      <form className="barcode-form" onSubmit={(e) => { e.preventDefault(); void lookup() }}>
        <input inputMode="numeric" aria-label="Barcode number" placeholder="Barcode number" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="primary-button" disabled={busy}>{busy ? 'Looking up…' : 'Look up'}</button>
        {hasDetector() && <button type="button" className="secondary-button" onClick={() => setScanning(!scanning)}><ScanBarcode size={16} />{scanning ? 'Stop' : 'Scan'}</button>}
      </form>
      {error && <p className="form-note warn" role="alert">{error}</p>}
      {product && portion && (
        <div className="food-detail">
          <h3>{product.name}{product.brand ? <small> · {product.brand}</small> : null}</h3>
          <p className="muted">Per 100 g: {product.per100.kcal} kcal · P {product.per100.protein} · C {product.per100.carbs} · F {product.per100.fat}</p>
          <label className="inline-field">Amount (g)<input type="number" min={1} value={grams} onChange={(e) => setGrams(Number(e.target.value))} /></label>
          <p><strong>{portion.kcal} kcal</strong> · P {portion.protein} g · C {portion.carbs} g · F {portion.fat} g</p>
          <div className="modal-actions"><button className="primary-button" disabled={!(grams > 0)} onClick={() => onAdd([{ name: product.name, grams, ...portion, source: 'barcode' }])}>Add</button></div>
        </div>
      )}
      <p className="form-note">Product data from Open Food Facts (open database, may contain errors).</p>
    </div>
  )
}

function ManualTab({ onAdd }: { onAdd: (i: NewItem[]) => void }) {
  const { update } = useStore()
  const [f, setF] = useState({ name: '', kcal: 0, protein: 0, carbs: 0, fat: 0 })
  const [save, setSave] = useState(false)
  const implied = Math.round(macroKcal(f))
  const mismatch = f.kcal > 0 && implied > 0 && Math.abs(implied - f.kcal) > Math.max(40, f.kcal * 0.25)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.name.trim() || f.kcal < 0) return
    if (save) update((s) => ({ ...s, customFoods: [{ id: uid(), servingLabel: '1 serving', ...f, name: f.name.trim() }, ...s.customFoods] }))
    onAdd([{ ...f, name: f.name.trim(), source: 'manual' }])
  }
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Math.max(0, Number(e.target.value)) })
  return (
    <form className="form" onSubmit={submit}>
      <label className="span-2">Food<input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>Calories (kcal)<input type="number" min={0} required value={f.kcal || ''} onChange={num('kcal')} /></label>
      <label>Protein (g)<input type="number" min={0} step=".1" value={f.protein || ''} onChange={num('protein')} /></label>
      <label>Carbs (g)<input type="number" min={0} step=".1" value={f.carbs || ''} onChange={num('carbs')} /></label>
      <label>Fat (g)<input type="number" min={0} step=".1" value={f.fat || ''} onChange={num('fat')} /></label>
      {mismatch && <p className="form-note warn span-2">These macros add up to about {implied} kcal. Double-check the label.</p>}
      <label className="check-label span-2"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} /> Save to my foods</label>
      <button className="primary-button wide">Add</button>
    </form>
  )
}
