import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type FamilyBoard, type FamilyItem } from '../lib/api'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { today, addDays } from '../lib/dates'

export default function Family() {
  const { session } = useStore()
  const { t } = useI18n()
  const [board, setBoard] = useState<FamilyBoard>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [kind, setKind] = useState<FamilyItem['kind']>('shopping')
  const [text, setText] = useState('')
  const [date, setDate] = useState(today())
  const token = session?.token
  useEffect(() => {
    if (!token) return
    let alive = true
    const load = () => api.familyBoard(token).then(b => { if (alive) { setBoard(b); setError('') } }).catch(e => { if (alive) { setBoard(undefined); setError(e.message) } })
    void load()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load() }, 30000)
    return () => { alive = false; clearInterval(timer) }
  }, [token])
  const change = async (action: Record<string, unknown>) => {
    if (!token || busy) return
    setBusy(true); setError('')
    try { setBoard(await api.changeFamilyBoard(token, action)); if (action.action === 'add') setText('') }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  const labels = { shopping: t('Shared shopping list'), invite: t('Workout invitations'), challenge: t('{f}Shared challenges', { f: '' }) }
  return <section className="family-space"><h1>{t('Build habits together')}</h1>
    <p>{t('Weight, food diaries, chats and personal workout logs stay private. Only items you publish here, response counts and check-ins are shared.')}</p>
    <Link className="secondary-button" to="/profile">{t('Manage family members')}</Link>
    {!token ? <div className="panel family-guest"><p>{t('Sign in to join the shared space and build habits together.')}</p><Link className="primary-button" to="/profile">{t('Sign in to use your family space')}</Link></div> : <>
      {error && <p role="alert">{error} <Link to="/pro">{t('View family plan')}</Link></p>}
      {!board && !error && <p role="status">{t('{l}Loading…', { l: '' })}</p>}
      {board && !board.joined && <button className="primary-button" disabled={busy} onClick={() => void change({ action: 'join' })}>{t('Agree and join shared space')}</button>}
      {board?.joined && <>
        <form className="panel family-form" onSubmit={e => { e.preventDefault(); void change({ action: 'add', kind, text, date }) }}>
          <label>{t('Type')}<select aria-label={t('Type')} value={kind} onChange={e => setKind(e.target.value as FamilyItem['kind'])}>{Object.entries(labels).map(([key,value]) => <option key={key} value={key}>{value}</option>)}</select></label>
          <label>{t('Details (include time and place)')}<input value={text} maxLength={160} required onChange={e => setText(e.target.value)} /></label>
          {kind==='challenge'&&<div className="challenge-presets">{[7,14,30].map(n=><button key={n} type="button" className="chip" aria-pressed={date===addDays(today(),n-1)} onClick={()=>setDate(addDays(today(),n-1))}>{n} {t('days')}</button>)}</div>}
          {kind !== 'shopping' && <label>{kind === 'challenge' ? t('Challenge end date') : t('Workout date')}<input type="date" required min={today()} value={date} onChange={e => setDate(e.target.value)} /></label>}
          <button className="primary-button" disabled={busy || !text.trim()}>{t('Share with family')}</button>
        </form>
        <p>{t('Challenge check-ins are voluntary, once per person per UTC day. No personal health data is read. Refreshes every 30 seconds.')}</p>
        {Object.entries(labels).map(([key,label]) => <section className="panel" key={key}><h2>{label}</h2>
          {!board.items.some(i => i.kind === key) && <p>{t('No items yet.')}</p>}
          {board.items.filter(i => i.kind === key).map(i => {
            const responded = i.mine.includes(i.kind === 'invite' ? 'accepted' : new Date().toISOString().slice(0,10))
            return <div className="family-item" key={i.id}><div><strong>{i.text}</strong>{i.date && <p>{i.date}</p>}
              {i.kind !== 'shopping' && <small>{i.responses} {i.kind === 'invite' ? t('attending') : t('total check-ins')}</small>}</div>
              <button className="secondary-button" disabled={busy || (i.kind === 'challenge' && i.date < new Date().toISOString().slice(0,10))} onClick={() => void change(i.kind === 'shopping' ? { action: 'done', id: i.id, done: !i.done } : { action: responded ? 'withdraw' : 'respond', id: i.id })}>{i.kind === 'shopping' ? (i.done ? t('Bought · undo') : t('Mark bought')) : responded ? t('Responded · undo') : i.kind === 'invite' ? t("I'll join") : t('{f}Check in today', { f: '' })}</button>
              {i.canDelete && <button className="link-button" disabled={busy} onClick={() => { if (confirm(t('Delete this shared item?'))) void change({ action: 'delete', id: i.id }) }}>{t('Delete')}</button>}
            </div>
          })}</section>)}
        <button className="secondary-button" disabled={busy} onClick={() => { if (confirm(t('Leave and delete your shared items and responses? Your family subscription is unaffected.'))) void change({ action: 'leave' }) }}>{t('Leave shared space')}</button>
      </>}
    </>}
  </section>
}
