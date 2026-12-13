import { useEffect,useState,useCallback } from 'react'
import { Link,useSearchParams } from 'react-router-dom'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { api,type ChallengeBoard } from '../lib/api'
import { publicAppUrl,shareText } from '../lib/share'
import { PageHeader } from '../components/ui'
export default function Challenges(){
 const {session,notify}=useStore(),{lang}=useI18n(),zh=lang==='zh'
 const [params,setParams]=useSearchParams()
 const [board,setBoard]=useState<ChallengeBoard>(),[nickname,setNickname]=useState(''),[title,setTitle]=useState(''),[duration,setDuration]=useState(7),[code,setCode]=useState(params.get('join')??sessionStorage.getItem('oki-challenge-invite')??''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{const value=params.get('join');if(value&&/^[a-f0-9]{32}$/.test(value)){sessionStorage.setItem('oki-challenge-invite',value);setCode(value);setParams({}, {replace:true})}},[params,setParams])
 const token=session?.token
 const load=useCallback(async()=>{if(token)setBoard(await api.challenges(token))},[token])
 useEffect(()=>{setBoard(undefined);void load().catch(e=>setError(e.message))},[load])
 const change=async(input:Record<string,unknown>)=>{if(!token||busy)return;setBusy(true);setError('');try{setBoard(await api.changeChallenge(token,input));if(input.action==='create')setTitle('');if(input.action==='join'){setCode('');sessionStorage.removeItem('oki-challenge-invite');setParams({}, {replace:true})}}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const validNick=nickname.trim().length>0&&!/[<>@]/.test(nickname)
 return <section className="challenge-page"><PageHeader eyebrow={zh?'好友':'Friends'} title={zh?'共同坚持挑战':'Consistency challenges'} subtitle={zh?'免费邀请制挑战。每天自愿打卡一次，按打卡天数排名；不公开健康数据。':'Free invite-only challenges. One voluntary check-in per UTC day; rankings count days, not weight or health metrics.'}/>
 {!token?<div className="panel"><p>{zh?'登录后创建挑战或接受邀请。':'Sign in to create or join a challenge.'}</p><Link className="primary-button" to="/profile">{zh?'登录 / 注册':'Sign in / register'}</Link></div>:<>
 <div className="panel"><h2>{zh?'开始或加入挑战':'Start or join'}</h2><label className="challenge-field">{zh?'挑战昵称（仅组内可见）':'Challenge nickname (group only)'}<input maxLength={30} value={nickname} onChange={e=>setNickname(e.target.value)} placeholder={zh?'不使用邮箱或真实姓名':'Avoid real names and email'}/></label>
 <form className="form" onSubmit={e=>{e.preventDefault();void change({action:'create',title,duration,nickname})}}><label>{zh?'挑战名称':'Challenge title'}<input required maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{zh?'挑战时长':'Duration'}<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[7,14,30].map(n=><option key={n} value={n}>{n} {zh?'天':'days'}</option>)}</select></label><button disabled={busy||!validNick||!title.trim()} className="primary-button">{zh?'创建挑战':'Create challenge'}</button></form>
 <form className="form challenge-join" onSubmit={e=>{e.preventDefault();void change({action:'join',code:code.trim(),nickname})}}><label>{zh?'邀请代码':'Invite code'}<input value={code} onChange={e=>setCode(e.target.value)} maxLength={32} required/></label><button className="secondary-button" disabled={busy||!validNick||!code.trim()}>{zh?'接受邀请并加入':'Accept invitation & join'}</button></form></div>
 {error&&<p role="alert" className="form-note warn">{error}</p>}
 <button className="secondary-button" onClick={()=>void load().catch(e=>setError(e.message))}>{zh?'刷新排名':'Refresh rankings'}</button>
 {board?.items.map(c=>{const mine=c.entries.find(e=>e.self);return <article className="panel challenge-card" key={c.id}><h2>{c.title}</h2><p>{c.start} – {c.end} · {c.duration} {zh?'天':'days'} · {c.status==='active'?(zh?'进行中':'Active'):c.status==='ended'?(zh?'已结束':'Ended'):(zh?'待开始':'Upcoming')}</p><p>{zh?'我的完成率':'My completion'}: {mine?.days??0}/{c.duration} ({Math.round((mine?.days??0)/c.duration*100)}%)</p><progress max={c.duration} value={mine?.days??0}/><button className="primary-button wide" disabled={busy||c.status!=='active'} onClick={()=>void change({action:c.checked?'undo':'checkin',id:c.id})}>{c.checked?(zh?'撤销今日打卡':'Undo today’s check-in'):(zh?'今日打卡':'Check in today')}</button><h3>{zh?'挑战排行榜':'Challenge leaderboard'}</h3><ol className="leaderboard">{c.entries.map((e,i)=><li key={i}><span>#{e.rank} {e.nickname}{e.self?(zh?'（我）':' (you)'):''}</span><strong>{e.days}/{c.duration}</strong></li>)}</ol>
 {c.owner&&c.code&&<div className="challenge-invite"><label>{zh?'仅分享给想邀请的人':'Share only with intended participants'}<input readOnly value={publicAppUrl+'/challenges?join='+c.code} onFocus={e=>e.target.select()}/></label><button className="secondary-button" onClick={()=>void shareText('OkiFit',zh?'一起坚持挑战':'Join my consistency challenge',publicAppUrl+'/challenges?join='+c.code).then(r=>{if(r==='copied')notify(zh?'已复制':'Copied')}).catch(e=>setError(e.message))}>{zh?'邀请好友':'Invite friends'}</button><button disabled={busy} className="link-button" onClick={()=>{if(confirm(zh?'旧邀请链接将失效，现有成员不受影响。':'Replace invite link? Existing members stay.'))void change({action:'rotate',id:c.id})}}>{zh?'重置邀请链接':'Replace invite link'}</button></div>}
 <button disabled={busy} className="link-button danger" onClick={()=>{if(confirm(c.owner?(zh?'删除整个挑战及全部打卡？':'Delete challenge and all check-ins?'):(zh?'退出并删除自己的打卡？':'Leave and erase your check-ins?')))void change({action:c.owner?'delete':'leave',id:c.id})}}>{c.owner?(zh?'删除挑战':'Delete challenge'):(zh?'退出挑战':'Leave challenge')}</button></article>})}
 </>}</section>
}
