import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { uid, useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { allGoals, bmi, cardLines, currentGoalValue, goalResult, validGoal, type CardOptions, type GoalResult } from '../lib/goals'
import { renderGoalCard, downloadCard, shareGoalCard } from '../lib/goalCard'
import { publicAppUrl } from '../lib/share'
import { api } from '../lib/api'
import { shortDate, today } from '../lib/dates'
import { LineChart } from './ui'
import { track } from '../lib/telemetry'
import { fromDisplayWeight, toDisplayWeight, wUnit } from '../lib/units'
import type { PersonalGoal } from '../types'

export function GoalCards() {
  const { state, update }=useStore()
  const { t }=useI18n()
  const [kind,setKind]=useState<PersonalGoal['kind']>('weight')
  const [target,setTarget]=useState('')
  const [weight,setWeight]=useState('')
  const [fat,setFat]=useState('')
  const [waist,setWaist]=useState('')
  const [date,setDate]=useState(today)
  const imperial=state.profile.unit==='imperial'
  const lengthFactor=imperial?2.54:1
  const waistUnit=imperial?'in':'cm'
  const displayValue=(value:number, goalKind:PersonalGoal['kind']) =>
    goalKind==='weight'?toDisplayWeight(value,state.profile.unit):goalKind==='waist'?value/lengthFactor:value
  const unit=(goalKind:PersonalGoal['kind']) =>
    goalKind==='weight'?wUnit(state.profile.unit):goalKind==='waist'?waistUnit:goalKind==='bodyFat'?'%':''
  const format=(value:number, goalKind:PersonalGoal['kind']) => {
    const shown=displayValue(value,goalKind).toFixed(goalKind==='workouts'?0:1)
    const suffix=unit(goalKind)
    return suffix==='%'?shown+suffix:suffix?shown+' '+suffix:shown
  }
  const [source,setSource]=useState<'manual'|'device'>('manual')
  const [error,setError]=useState('')
  const [selected,setSelected]=useState<string>()
  const results=allGoals(state).map(g=>goalResult(state,g)).filter((g):g is GoalResult=>!!g)
  const chosen=results.find(r=>r.goal.id===selected && r.achieved)
  const names={weight:t('Weight'),bmi:'BMI',bodyFat:t('Body fat'),workouts:t('Total workouts'),waist:t('Waist')}
  const currentBmi=bmi(currentGoalValue(state,'weight')??0,state.profile.heightCm)
  const addGoal=(e:React.FormEvent)=>{
    e.preventDefault();setError('')
    const start=currentGoalValue(state,kind)
    if(start===undefined) {setError(t('Record a current measurement first.'));return}
    const g:PersonalGoal={id:uid(),kind,start,target:kind==='weight'?fromDisplayWeight(Number(target),state.profile.unit):kind==='waist'?Math.round(Number(target)*lengthFactor*10)/10:Number(target),started:today(),heightCm:kind==='bmi'?state.profile.heightCm:undefined}
    if(!validGoal(g)){setError(t('Enter a valid target different from today; workout targets must exceed your current count.'));return}
    update(s=>({...s,goals:[...s.goals,g]}));setTarget('')
  }
  const record=(e:React.FormEvent)=>{
    e.preventDefault();setError('')
    const kg=fromDisplayWeight(Number(weight),state.profile.unit),percent=Number(fat),cm=Math.round(Number(waist)*lengthFactor*10)/10
    if((weight && (!Number.isFinite(kg)||kg<30||kg>300))||(fat&&(!Number.isFinite(percent)||percent<=0||percent>=100))||(waist&&(!Number.isFinite(cm)||cm<10||cm>300))||(!weight&&!fat&&!waist)){
      setError(t('Enter a valid weight, body fat or waist measurement.'));return
    }
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today()){setError(t('Choose today or an earlier date.'));return}
    update(s=>({...s,profile:weight&&(date===today()||!s.weightHistory.some(w=>w.date>date&&w.date<=today()))?{...s.profile,weightKg:kg}:s.profile,
      weightHistory:weight?[...s.weightHistory.filter(w=>w.date!==date),{id:s.weightHistory.find(w=>w.date===date)?.id??uid(),date,weightKg:kg}].sort((a,b)=>a.date.localeCompare(b.date)):s.weightHistory,
      bodyFatHistory:fat?[...s.bodyFatHistory.filter(w=>w.date!==date),{id:s.bodyFatHistory.find(w=>w.date===date)?.id??uid(),date,percent,source}].sort((a,b)=>a.date.localeCompare(b.date)):s.bodyFatHistory,
      measurements:waist?[...s.measurements.filter(m=>m.kind!=='waist'||m.date!==date),
        {id:s.measurements.find(m=>m.kind==='waist'&&m.date===date)?.id??uid(),date,kind:'waist',cm}]:s.measurements}))
    setWeight('');setFat('');setWaist('')
  }
  return <section className="goal-section panel dt-goals" id="outcome-goals"><h2>{t('Goals & share cards')}</h2>
    <div className="goal-list">{results.map(r=><article key={r.goal.id} className="goal-item">
      <h3>{names[r.goal.kind]} · {r.goal.kind==='waist'?format(r.goal.target,r.goal.kind):r.goal.kind==='weight'?toDisplayWeight(r.goal.target,state.profile.unit):r.goal.target}{r.goal.kind==='bodyFat'?'%':''}</h3>
      <dl className="goal-measurements">
        <div><dt>{t('Starting value')}</dt><dd>{format(r.goal.start,r.goal.kind)}</dd></div>
        <div><dt>{t('Latest value')}</dt><dd>{format(r.current,r.goal.kind)}</dd></div>
        <div><dt>{t('Target value')}</dt><dd>{format(r.goal.target,r.goal.kind)}</dd></div>
      </dl>
      <progress aria-label={names[r.goal.kind]} value={r.achieved?100:r.progress} max={100}/>
      {!r.achieved&&<small>{t('{n}% complete',{n:Math.min(99,Math.round(r.progress))})}</small>}
      {r.history.length>0&&<details className="goal-history"><summary>{t('Measurement history')}</summary>
        {r.history.length>=2&&<LineChart points={r.history.slice(-20).map(point=>({x:shortDate(point.date),y:displayValue(point.value,r.goal.kind)}))}
          format={v=>v.toFixed(r.goal.kind==='workouts'?0:1)} />}
        <ul>{r.history.slice(-20).reverse().map((point,i)=><li key={point.date+'-'+i}><span>{point.date}</span><strong>{format(point.value,r.goal.kind)}</strong></li>)}</ul>
      </details>}
      {r.achieved&&<p>{t('First reached on {date}',{date:r.achieved.date})}</p>}
      {r.achieved&&<button className="primary-button" onClick={()=>setSelected(r.goal.id)}>{t('Create achievement card')}</button>}
      {r.goal.kind==='bmi'&&<small>{t('Calculated using goal-start height: {n} cm.', { n: r.goal.heightCm ?? '-' })}</small>}
      {r.goal.id!=='profile-weight-goal'&&<button className="link-button goal-delete" onClick={()=>{if(confirm(t('Delete this goal?')))update(s=>({...s,goals:s.goals.filter(g=>g.id!==r.goal.id),deleted:[...s.deleted,r.goal.id]}))}}>{t('Delete goal')}</button>}
    </article>)}</div>
    {chosen&&<GoalPreview key={chosen.goal.id} result={chosen} onClose={()=>setSelected(undefined)}/>}
    <div className="compact-goal-actions">
      <details className="compact-goal-action">
        <summary>{t('Log measurement')}</summary>
    <form className="goal-form dt-goal-form" onSubmit={record}>
      <label>{t('Measurement date')}<input type="date" max={today()} required value={date} onChange={e=>setDate(e.target.value)} /></label>
      <label>{t('Waist')} ({waistUnit})<input aria-label={t('Waist measurement')} type="number" inputMode="decimal" step="0.1" value={waist} onChange={e=>setWaist(e.target.value)} /></label>
      <label>{t('Log today’s weight')} ({wUnit(state.profile.unit)})<input aria-label={t('Today weight')} type="number" step="0.1" value={weight} onChange={e=>setWeight(e.target.value)} /></label>
      <label>{t('Log today’s body fat')} (%)<input aria-label={t('Today body fat')} type="number" min="0.1" max="99.9" step="0.1" value={fat} onChange={e=>setFat(e.target.value)} /></label>
      <label>{t('Body fat source')}<select aria-label="Body fat source" value={source} onChange={e=>setSource(e.target.value as typeof source)}><option value="manual">{t('Manually logged measurement')}</option><option value="device">{t('Entered device reading')}</option></select></label>
      <button className="secondary-button">{t('Save measurements')}</button>
    </form>
      </details>
      <details className="compact-goal-action">
        <summary>{t('Add goal')}</summary>
    <form className="goal-form dt-goal-form" onSubmit={addGoal}>
      <label>{t('Goal type')}<select aria-label="Goal type" value={kind} onChange={e=>{setKind(e.target.value as typeof kind);setTarget('')}}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>{t('Target value')} {unit(kind)?`(${unit(kind)})`:''}<input aria-label="Target value" type="number" required min="0.1" step={kind==='workouts'?'1':'0.1'} value={target} onChange={e=>setTarget(e.target.value)} /></label>
      <button className="primary-button">{t('Set goal')}</button>
    </form>
      </details>
    </div>
    {error&&<p role="alert">{error}</p>}
    <details className="compact-goal-help">
      <summary>{t('About body measurements')}</summary>
    <p>{t('Current BMI')}: <strong>{currentBmi?.toFixed(1)??'—'}</strong> · {t('BMI = kg ÷ m², not body fat percentage.')}</p>
    <p>{t('Goals are personal choices, not health assessments. Body fat uses only measurements you record.')}</p>
    <p>{t('Compare waist and body fat using the same method under similar conditions.')}</p>
    <details><summary>{t('Body fat history')}</summary>{state.bodyFatHistory.map(x=><p key={x.id}>{x.date} · {x.percent}% · {x.source==='device'?t('Device reading'):t('Manual entry')} <button className="link-button" onClick={()=>{if(confirm(t('Delete this reading? Achievements will be recalculated.')))update(s=>({...s,bodyFatHistory:s.bodyFatHistory.filter(b=>b.id!==x.id),deleted:[...s.deleted,x.id]}))}}>{t('Delete')}</button></p>)}</details>
    </details>
  </section>
}

function GoalPreview({result,onClose}:{result:GoalResult;onClose:()=>void}) {
  const {session,state,notify}=useStore();const {t,lang}=useI18n()
  const [options,setOptions]=useState<CardOptions>({values:false,chart:false,elapsed:false})
  const [invite,setInvite]=useState(publicAppUrl)
  const [card,setCard]=useState<{blob:Blob;url:string;signature:string}>()
  const [error,setError]=useState('');const [busy,setBusy]=useState(false)
  const signature=JSON.stringify({result,options,invite,lang,unit:state.profile.unit})
  useEffect(()=>{let live=true;if(session)void api.social(session.token).then(s=>{if(live)setInvite(`${publicAppUrl}/?ref=${s.inviteCode}`)}).catch(()=>{if(live)setError(t('Referral unavailable; QR still opens OkiFit.'))});return()=>{live=false}},[session,lang,t])
  useEffect(()=>{let live=true;let url:string|undefined
    void renderGoalCard(result,options,lang,invite,state.profile.unit==='imperial').then(blob=>{if(live){url=URL.createObjectURL(blob);setCard({blob,url,signature})}}).catch(()=>{if(live)setError(t('Could not generate image. Please retry.'))})
    return()=>{live=false;if(url)URL.revokeObjectURL(url)}
  },[signature,result,options,lang,t,invite,state.profile.unit])
  const ready=card?.signature===signature
  const photo=async(file?:File)=>{
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){setError(t('Choose a JPG, PNG or WebP smaller than 10 MB.'));return}
    const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file)})
    setOptions(o=>({...o,photo:data}))
  }
  const share=async()=>{if(!ready||!card)return;setBusy(true);setError('')
    try{const outcome=await shareGoalCard(card.blob,invite,cardLines(result,options,lang,state.profile.unit==='imperial').title);if(outcome!=='cancelled'){track(outcome==='shared'?'goal_card_shared':'goal_card_downloaded');notify(outcome==='downloaded'?t('Image downloaded. Upload it to your preferred platform.'):t('Handed to system sharing; you choose whether to post.'))}}catch{setError(t('System sharing failed; use Download image.'))}finally{setBusy(false)}
  }
  return <div className="goal-preview"><h3>{t('Preview before sharing')}</h3>
    <p>{t('Values and elapsed time are hidden by default. Photos stay on this device until you choose to share.')}</p>
    <div className="goal-options">{(['values','chart','elapsed'] as const).map(k=><label key={k}><input type="checkbox" checked={options[k]} disabled={k==='chart'&&!options.values} onChange={e=>setOptions(o=>({...o,[k]:e.target.checked,...(k==='values'&&!e.target.checked?{chart:false}:{})}))}/>{({values:t('Show values'),chart:t('Show trend'),elapsed:t('Show elapsed time')})[k]}</label>)}</div>
    <label>{t('Add photo (optional)')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void photo(e.target.files?.[0]).catch(()=>setError(t('Could not read image')))}/></label>
    {options.photo&&<button className="link-button" onClick={()=>setOptions(o=>({...o,photo:undefined}))}>{t('Remove photo')}</button>}
    {ready&&card?<img className="goal-card-image" src={card.url} alt={t('Achievement card to be shared')}/>:<p role="status">{t('Generating preview…')}</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="goal-options"><button className="primary-button" disabled={!ready||busy} onClick={()=>void share()}>{t('Share image')}</button><button className="secondary-button" disabled={!ready} onClick={()=>{if(card){downloadCard(card.blob);track('goal_card_downloaded')}}}>{t('Download image')}</button><button className="secondary-button" onClick={onClose}>{t('Close')}</button></div>
    <p>{session?t('QR contains your referral link, never health values.'):<Link to="/profile">{t('Sign in for a personal referral QR')}</Link>}</p>
  </div>
}
