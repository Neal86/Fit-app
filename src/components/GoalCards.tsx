import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { uid, useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { allGoals, bmi, cardLines, currentGoalValue, goalResult, validGoal, type CardOptions, type GoalResult } from '../lib/goals'
import { renderGoalCard, downloadCard, shareGoalCard } from '../lib/goalCard'
import { publicAppUrl } from '../lib/share'
import { api } from '../lib/api'
import { today } from '../lib/dates'
import { track } from '../lib/telemetry'
import { fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'
import type { PersonalGoal } from '../types'

export function GoalCards() {
  const { state, update }=useStore()
  const { lang }=useI18n();const zh=lang==='zh'
  const [kind,setKind]=useState<PersonalGoal['kind']>('weight')
  const [target,setTarget]=useState('')
  const [weight,setWeight]=useState('')
  const [fat,setFat]=useState('')
  const [source,setSource]=useState<'manual'|'device'>('manual')
  const [error,setError]=useState('')
  const [selected,setSelected]=useState<string>()
  const results=allGoals(state).map(g=>goalResult(state,g)).filter((g):g is GoalResult=>!!g)
  const chosen=results.find(r=>r.goal.id===selected && r.achieved)
  const names={weight:zh?'体重':'Weight',bmi:'BMI',bodyFat:zh?'体脂率':'Body fat',workouts:zh?'累计训练次数':'Total workouts'}
  const currentBmi=bmi(currentGoalValue(state,'weight')??0,state.profile.heightCm)
  const addGoal=(e:React.FormEvent)=>{
    e.preventDefault();setError('')
    const start=currentGoalValue(state,kind)
    if(start===undefined) {setError(zh?'请先记录当前测量值。':'Record a current measurement first.');return}
    const g:PersonalGoal={id:uid(),kind,start,target:kind==='weight'?fromDisplayWeight(Number(target),state.profile.unit):Number(target),started:today(),heightCm:kind==='bmi'?state.profile.heightCm:undefined}
    if(!validGoal(g)){setError(zh?'请输入与当前值不同的有效目标；训练次数必须高于当前次数。':'Enter a valid target different from today; workout targets must exceed your current count.');return}
    update(s=>({...s,goals:[...s.goals,g]}));setTarget('')
  }
  const record=(e:React.FormEvent)=>{
    e.preventDefault();setError('')
    const kg=fromDisplayWeight(Number(weight),state.profile.unit),percent=Number(fat),date=today()
    if((weight && (!Number.isFinite(kg)||kg<30||kg>300))||(fat&&(!Number.isFinite(percent)||percent<=0||percent>=100))||(!weight&&!fat)){setError(zh?'请填写有效的体重或体脂率。':'Enter a valid weight or body fat measurement.');return}
    update(s=>({...s,profile:weight?{...s.profile,weightKg:kg}:s.profile,
      weightHistory:weight?[...s.weightHistory.filter(w=>w.date!==date),{id:s.weightHistory.find(w=>w.date===date)?.id??uid(),date,weightKg:kg}].sort((a,b)=>a.date.localeCompare(b.date)):s.weightHistory,
      bodyFatHistory:fat?[...s.bodyFatHistory.filter(w=>w.date!==date),{id:s.bodyFatHistory.find(w=>w.date===date)?.id??uid(),date,percent,source}].sort((a,b)=>a.date.localeCompare(b.date)):s.bodyFatHistory}))
    setWeight('');setFat('')
  }
  return <section className="goal-section panel dt-goals"><h2>{zh?'目标与分享卡':'Goals & share cards'}</h2>
    <p>{zh?'当前 BMI':'Current BMI'}: <strong>{currentBmi?.toFixed(1)??'—'}</strong> · {zh?'BMI＝kg ÷ m²，不是体脂率。':'BMI = kg ÷ m², not body fat percentage.'}</p>
    <p>{zh?'目标由你设定，不代表健康诊断。体脂率只使用你记录的测量值。':'Goals are personal choices, not health assessments. Body fat uses only measurements you record.'}</p>
    <form className="goal-form dt-goal-form" onSubmit={record}>
      <label>{zh?'记录今日体重':'Log today’s weight'} ({wUnit(state.profile.unit)})<input aria-label={zh?'今日体重':'Today weight'} type="number" step="0.1" value={weight} onChange={e=>setWeight(e.target.value)} /></label>
      <label>{zh?'记录今日体脂率':'Log today’s body fat'} (%)<input aria-label={zh?'今日体脂率':'Today body fat'} type="number" min="0.1" max="99.9" step="0.1" value={fat} onChange={e=>setFat(e.target.value)} /></label>
      <label>{zh?'体脂率来源':'Body fat source'}<select aria-label="Body fat source" value={source} onChange={e=>setSource(e.target.value as typeof source)}><option value="manual">{zh?'手动记录测量结果':'Manually logged measurement'}</option><option value="device">{zh?'录入设备读数':'Entered device reading'}</option></select></label>
      <button className="secondary-button">{zh?'保存测量':'Save measurements'}</button>
    </form>
    <details><summary>{zh?'体脂率记录':'Body fat history'}</summary>{state.bodyFatHistory.map(x=><p key={x.id}>{x.date} · {x.percent}% · {x.source==='device'?(zh?'设备读数':'Device reading'):(zh?'手动记录':'Manual entry')} <button className="link-button" onClick={()=>{if(confirm(zh?'删除这条记录？相关达成卡会重新计算。':'Delete this reading? Achievements will be recalculated.'))update(s=>({...s,bodyFatHistory:s.bodyFatHistory.filter(b=>b.id!==x.id),deleted:[...s.deleted,x.id]}))}}>{zh?'删除':'Delete'}</button></p>)}</details>
    <form className="goal-form dt-goal-form" onSubmit={addGoal}>
      <label>{zh?'目标类型':'Goal type'}<select aria-label="Goal type" value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setTarget('')}}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>{zh?'目标值':'Target value'} {kind==='weight'?`(${wUnit(state.profile.unit)})`:kind==='bodyFat'?'(%)':''}<input aria-label="Target value" type="number" required min="0.1" step={kind==='workouts'?'1':'0.1'} value={target} onChange={e=>setTarget(e.target.value)} /></label>
      <button className="primary-button">{zh?'设定目标':'Set goal'}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    <div className="goal-list">{results.map(r=><article key={r.goal.id} className="goal-item">
      <h3>{names[r.goal.kind]} · {r.goal.kind==='weight'?toDisplayWeight(r.goal.target,state.profile.unit):r.goal.target}{r.goal.kind==='bodyFat'?'%':''}</h3>
      <progress aria-label={names[r.goal.kind]} value={r.achieved?100:r.progress} max={100}/>
      <p>{r.achieved?(zh?'🎯 目标已达成！可以生成分享卡。':'🎯 Goal achieved! Your share card is ready.'):(zh?'持续记录，达成时会在这里提醒。':'Keep logging. Your achievement will appear here.')}</p>
      {r.achieved&&<button className="primary-button" onClick={()=>setSelected(r.goal.id)}>{zh?'生成目标达成卡':'Create achievement card'}</button>}
      {r.goal.kind==='bmi'&&<small>{zh?`按设定目标时的身高 ${r.goal.heightCm} cm 计算。`:`Calculated using goal-start height: ${r.goal.heightCm} cm.`}</small>}
      {r.goal.id!=='profile-weight-goal'&&<button className="link-button" onClick={()=>{if(confirm(zh?'删除这个目标？':'Delete this goal?'))update(s=>({...s,goals:s.goals.filter(g=>g.id!==r.goal.id),deleted:[...s.deleted,r.goal.id]}))}}>{zh?'删除目标':'Delete goal'}</button>}
    </article>)}</div>
    {chosen&&<GoalPreview key={chosen.goal.id} result={chosen} onClose={()=>setSelected(undefined)}/>}
  </section>
}

function GoalPreview({result,onClose}:{result:GoalResult;onClose:()=>void}) {
  const {session,state,notify}=useStore();const {lang}=useI18n();const zh=lang==='zh'
  const [options,setOptions]=useState<CardOptions>({values:false,chart:false,elapsed:false})
  const [invite,setInvite]=useState(publicAppUrl)
  const [card,setCard]=useState<{blob:Blob;url:string;signature:string}>()
  const [error,setError]=useState('');const [busy,setBusy]=useState(false)
  const signature=JSON.stringify({result,options,invite,lang,unit:state.profile.unit})
  useEffect(()=>{let live=true;if(session)void api.social(session.token).then(s=>{if(live)setInvite(`${publicAppUrl}/?ref=${s.inviteCode}`)}).catch(()=>{if(live)setError(zh?'邀请链接暂未加载，二维码仍可打开 OkiFit。':'Referral unavailable; QR still opens OkiFit.')});return()=>{live=false}},[session,zh])
  useEffect(()=>{let live=true;let url:string|undefined
    void renderGoalCard(result,options,zh,invite,state.profile.unit==='imperial').then(blob=>{if(live){url=URL.createObjectURL(blob);setCard({blob,url,signature})}}).catch(()=>{if(live)setError(zh?'生成图片失败，请重试。':'Could not generate image. Please retry.')})
    return()=>{live=false;if(url)URL.revokeObjectURL(url)}
  },[signature,result,options,zh,invite,state.profile.unit])
  const ready=card?.signature===signature
  const photo=async(file?:File)=>{
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){setError(zh?'请选择小于 10 MB 的 JPG、PNG 或 WebP 图片。':'Choose a JPG, PNG or WebP smaller than 10 MB.');return}
    const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file)})
    setOptions(o=>({...o,photo:data}))
  }
  const share=async()=>{if(!ready||!card)return;setBusy(true);setError('')
    try{const outcome=await shareGoalCard(card.blob,invite,cardLines(result,options,zh,state.profile.unit==='imperial').title);if(outcome!=='cancelled'){track(outcome==='shared'?'goal_card_shared':'goal_card_downloaded');notify(outcome==='downloaded'?(zh?'图片已下载，请上传到你想分享的平台。':'Image downloaded. Upload it to your preferred platform.'):(zh?'已交给系统分享，是否发布由你选择。':'Handed to system sharing; you choose whether to post.'))}}catch{setError(zh?'系统分享失败，可使用下载图片。':'System sharing failed; use Download image.')}finally{setBusy(false)}
  }
  return <div className="goal-preview"><h3>{zh?'分享前预览':'Preview before sharing'}</h3>
    <p>{zh?'默认隐藏数值和用时；照片仅在本机生成图片，不会自动上传或发布。':'Values and elapsed time are hidden by default. Photos stay on this device until you choose to share.'}</p>
    <div className="goal-options">{(['values','chart','elapsed'] as const).map(k=><label key={k}><input type="checkbox" checked={options[k]} disabled={k==='chart'&&!options.values} onChange={e=>setOptions(o=>({...o,[k]:e.target.checked,...(k==='values'&&!e.target.checked?{chart:false}:{})}))}/>{({values:zh?'显示数值':'Show values',chart:zh?'显示变化曲线':'Show trend',elapsed:zh?'显示用时':'Show elapsed time'})[k]}</label>)}</div>
    <label>{zh?'添加照片（可选）':'Add photo (optional)'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void photo(e.target.files?.[0]).catch(()=>setError(zh?'读取图片失败':'Could not read image'))}/></label>
    {options.photo&&<button className="link-button" onClick={()=>setOptions(o=>({...o,photo:undefined}))}>{zh?'移除照片':'Remove photo'}</button>}
    {ready&&card?<img className="goal-card-image" src={card.url} alt={zh?'即将分享的目标达成卡':'Achievement card to be shared'}/>:<p role="status">{zh?'正在生成预览…':'Generating preview…'}</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="goal-options"><button className="primary-button" disabled={!ready||busy} onClick={()=>void share()}>{zh?'分享图片':'Share image'}</button><button className="secondary-button" disabled={!ready} onClick={()=>{if(card){downloadCard(card.blob);track('goal_card_downloaded')}}}>{zh?'下载图片':'Download image'}</button><button className="secondary-button" onClick={onClose}>{zh?'关闭':'Close'}</button></div>
    <p>{session?(zh?'二维码包含你的邀请链接，不含健康数值。':'QR contains your referral link, never health values.'):<Link to="/profile">{zh?'登录后可使用个人邀请二维码':'Sign in for a personal referral QR'}</Link>}</p>
  </div>
}
