import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type FamilyBoard, type FamilyItem } from '../lib/api'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { today, addDays } from '../lib/dates'

export default function Family() {
  const { session } = useStore()
  const { lang } = useI18n()
  const zh = lang === 'zh'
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
  const labels = zh ? { shopping: '共同购物清单', invite: '训练邀请', challenge: '共同挑战' } : { shopping: 'Shared shopping list', invite: 'Workout invitations', challenge: 'Shared challenges' }
  return <section className="family-space"><h1>{zh ? '与家人一起坚持' : 'Build habits together'}</h1>
    <p>{zh ? '体重、饮食日记、聊天和个人训练记录始终私密。加入后，仅这里主动发布的事项、回应人数和打卡次数对家人可见。' : 'Weight, food diaries, chats and personal workout logs stay private. Only items you publish here, response counts and check-ins are shared.'}</p>
    <Link className="secondary-button" to="/profile">{zh ? '管理家庭成员' : 'Manage family members'}</Link>
    {!token ? <div className="panel family-guest"><p>{zh ? '登录后即可加入共同空间，邀请好友一起坚持。' : 'Sign in to join the shared space and build habits together.'}</p><Link className="primary-button" to="/profile">{zh ? '登录以使用家庭空间' : 'Sign in to use your family space'}</Link></div> : <>
      {error && <p role="alert">{error} <Link to="/pro">{zh ? '查看家庭套餐' : 'View family plan'}</Link></p>}
      {!board && !error && <p role="status">{zh ? '正在载入…' : 'Loading…'}</p>}
      {board && !board.joined && <button className="primary-button" disabled={busy} onClick={() => void change({ action: 'join' })}>{zh ? '同意并加入共同空间' : 'Agree and join shared space'}</button>}
      {board?.joined && <>
        <form className="panel family-form" onSubmit={e => { e.preventDefault(); void change({ action: 'add', kind, text, date }) }}>
          <label>{zh ? '类型' : 'Type'}<select aria-label={zh ? '类型' : 'Type'} value={kind} onChange={e => setKind(e.target.value as FamilyItem['kind'])}>{Object.entries(labels).map(([key,value]) => <option key={key} value={key}>{value}</option>)}</select></label>
          <label>{zh ? '内容（可写时间和地点）' : 'Details (include time and place)'}<input value={text} maxLength={160} required onChange={e => setText(e.target.value)} /></label>
          {kind==='challenge'&&<div className="challenge-presets">{[7,14,30].map(n=><button key={n} type="button" className="chip" aria-pressed={date===addDays(today(),n-1)} onClick={()=>setDate(addDays(today(),n-1))}>{n} {zh?'天':'days'}</button>)}</div>}
          {kind !== 'shopping' && <label>{kind === 'challenge' ? (zh ? '挑战结束日期' : 'Challenge end date') : (zh ? '训练日期' : 'Workout date')}<input type="date" required min={today()} value={date} onChange={e => setDate(e.target.value)} /></label>}
          <button className="primary-button" disabled={busy || !text.trim()}>{zh ? '发布给家人' : 'Share with family'}</button>
        </form>
        <p>{zh ? '挑战打卡完全自愿，每人每天一次（按 UTC 日切换），不会读取个人健康数据。每 30 秒刷新。' : 'Challenge check-ins are voluntary, once per person per UTC day. No personal health data is read. Refreshes every 30 seconds.'}</p>
        {Object.entries(labels).map(([key,label]) => <section className="panel" key={key}><h2>{label}</h2>
          {!board.items.some(i => i.kind === key) && <p>{zh ? '还没有事项。' : 'No items yet.'}</p>}
          {board.items.filter(i => i.kind === key).map(i => {
            const responded = i.mine.includes(i.kind === 'invite' ? 'accepted' : new Date().toISOString().slice(0,10))
            return <div className="family-item" key={i.id}><div><strong>{i.text}</strong>{i.date && <p>{i.date}</p>}
              {i.kind !== 'shopping' && <small>{i.responses} {i.kind === 'invite' ? (zh ? '人参加' : 'attending') : (zh ? '次共同打卡' : 'total check-ins')}</small>}</div>
              <button className="secondary-button" disabled={busy || (i.kind === 'challenge' && i.date < new Date().toISOString().slice(0,10))} onClick={() => void change(i.kind === 'shopping' ? { action: 'done', id: i.id, done: !i.done } : { action: responded ? 'withdraw' : 'respond', id: i.id })}>{i.kind === 'shopping' ? (i.done ? (zh ? '已买好 · 撤销' : 'Bought · undo') : (zh ? '标记买好' : 'Mark bought')) : responded ? (zh ? '已回应 · 撤销' : 'Responded · undo') : i.kind === 'invite' ? (zh ? '我参加' : "I'll join") : (zh ? '今天打卡' : 'Check in today')}</button>
              {i.canDelete && <button className="link-button" disabled={busy} onClick={() => { if (confirm(zh ? '删除这条共享事项？' : 'Delete this shared item?')) void change({ action: 'delete', id: i.id }) }}>{zh ? '删除' : 'Delete'}</button>}
            </div>
          })}</section>)}
        <button className="secondary-button" disabled={busy} onClick={() => { if (confirm(zh ? '退出共同空间并删除你发布的事项和回应？家庭套餐不受影响。' : 'Leave and delete your shared items and responses? Your family subscription is unaffected.')) void change({ action: 'leave' }) }}>{zh ? '退出共同空间' : 'Leave shared space'}</button>
      </>}
    </>}
  </section>
}
