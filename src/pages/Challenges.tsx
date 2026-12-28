import { useEffect,useState,useCallback } from 'react'
import { Link,useSearchParams } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api,type ChallengeBoard } from '../lib/api'
import { publicAppUrl,shareText } from '../lib/share'
import { PageHeader } from '../components/ui'
export default function Challenges(){
 const {session,notify}=useStore(),{t}=useI18n()
 const [params,setParams]=useSearchParams()
 const [board,setBoard]=useState<ChallengeBoard>(),[nickname,setNickname]=useState(''),[title,setTitle]=useState(''),[duration,setDuration]=useState(7),[code,setCode]=useState(params.get('join')??sessionStorage.getItem('oki-challenge-invite')??''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{const value=params.get('join');if(value&&/^[a-f0-9]{32}$/.test(value)){sessionStorage.setItem('oki-challenge-invite',value);setCode(value);setParams({}, {replace:true})}},[params,setParams])
 const token=session?.token
 const load=useCallback(async()=>{if(token)setBoard(await api.challenges(token))},[token])
 useEffect(()=>{setBoard(undefined);void load().catch(e=>setError(e.message))},[load])
 const change=async(input:Record<string,unknown>)=>{if(!token||busy)return;setBusy(true);setError('');try{setBoard(await api.changeChallenge(token,input));if(input.action==='create')setTitle('');if(input.action==='join'){setCode('');sessionStorage.removeItem('oki-challenge-invite');setParams({}, {replace:true})}}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const validNick=nickname.trim().length>0&&!/[<>@]/.test(nickname)
 return <section className="challenge-page"><PageHeader eyebrow={t('Friends')} title={t('Consistency challenges')} subtitle={t('Free invite-only challenges. One voluntary check-in per UTC day; rankings count days, not weight or health metrics.')}/>
 {!token?<div className="panel"><p>{t('Sign in to create or join a challenge.')}</p><Link className="primary-button" to="/profile">{t('Sign in / register')}</Link></div>:<>
 <div className="panel"><h2>{t('Start or join')}</h2><label className="challenge-field">{t('Challenge nickname (group only)')}<input maxLength={30} value={nickname} onChange={e=>setNickname(e.target.value)} placeholder={t('Avoid real names and email')}/></label>
 <form className="form" onSubmit={e=>{e.preventDefault();void change({action:'create',title,duration,nickname})}}><label>{t('Challenge title')}<input required maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{t('Duration')}<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[7,14,30].map(n=><option key={n} value={n}>{n} {t('days')}</option>)}</select></label><button disabled={busy||!validNick||!title.trim()} className="primary-button">{t('Create challenge')}</button></form>
 <form className="form challenge-join" onSubmit={e=>{e.preventDefault();void change({action:'join',code:code.trim(),nickname})}}><label>{t('Invite code')}<input value={code} onChange={e=>setCode(e.target.value)} maxLength={32} required/></label><button className="secondary-button" disabled={busy||!validNick||!code.trim()}>{t('Accept invitation & join')}</button></form></div>
 {error&&<p role="alert" className="form-note warn">{error}</p>}
 <button className="secondary-button" onClick={()=>void load().catch(e=>setError(e.message))}>{t('Refresh rankings')}</button>
 {board?.items.map(c=>{const mine=c.entries.find(e=>e.self);return <article className="panel challenge-card" key={c.id}><h2>{c.title}</h2><p>{c.start} – {c.end} · {c.duration} {t('days')} · {c.status==='active'?t('Active'):c.status==='ended'?t('Ended'):t('{c}Upcoming', { c: '' })}</p><p>{t('My completion')}: {mine?.days??0}/{c.duration} ({Math.round((mine?.days??0)/c.duration*100)}%)</p><progress max={c.duration} value={mine?.days??0}/><button className="primary-button wide" disabled={busy||c.status!=='active'} onClick={()=>void change({action:c.checked?'undo':'checkin',id:c.id})}>{c.checked?t('Undo today’s check-in'):t('Check in today')}</button><h3>{t('Challenge leaderboard')}</h3><ol className="leaderboard">{c.entries.map((e,i)=><li key={i}><span>#{e.rank} {e.nickname}{e.self?t(' (you)'):''}</span><strong>{e.days}/{c.duration}</strong></li>)}</ol>
 {c.owner&&c.code&&<div className="challenge-invite"><label>{t('Share only with intended participants')}<input readOnly value={publicAppUrl+'/challenges?join='+c.code} onFocus={e=>e.target.select()}/></label><button className="secondary-button" onClick={()=>void shareText('OkiFit',t('Join my consistency challenge'),publicAppUrl+'/challenges?join='+c.code).then(r=>{if(r==='copied')notify(t('Copied'))}).catch(e=>setError(e.message))}>{t('Invite friends')}</button><button disabled={busy} className="link-button" onClick={()=>{if(confirm(t('Replace invite link? Existing members stay.')))void change({action:'rotate',id:c.id})}}>{t('Replace invite link')}</button></div>}
 <button disabled={busy} className="link-button danger" onClick={()=>{if(confirm(c.owner?t('Delete challenge and all check-ins?'):t('Leave and erase your check-ins?')))void change({action:c.owner?'delete':'leave',id:c.id})}}>{c.owner?t('Delete challenge'):t('Leave challenge')}</button></article>})}
 </>}</section>
}
