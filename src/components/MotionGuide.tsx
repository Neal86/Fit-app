import { useEffect,useState } from 'react'
import { useI18n } from '../i18n'
import { motionPoses } from '../lib/motionPoses'
export function MotionGuide({id}:{id:string}){
 const {lang}=useI18n();const zh=lang==='zh';const [phase,setPhase]=useState(0),[playing,setPlaying]=useState(false)
 const pair=motionPoses[id.replace(/-\d+$/,'')]
 useEffect(()=>{setPhase(0);setPlaying(false)},[id])
 useEffect(()=>{if(!playing)return;const timer=window.setInterval(()=>setPhase(v=>1-v),1100);return()=>clearInterval(timer)},[playing])
 if(!pair)return null
 const p=pair[phase]
 const line=(a:number[])=>a.reduce((s,n,i)=>s+(i%2===0?(i?' ':'')+n+',':n),'')
 return <div className="motion-guide"><svg viewBox="0 0 220 210" role="img" aria-label={zh?'简化动作姿势示意':'Simplified exercise pose illustration'}><path d="M12 191 H208" stroke="var(--line)" strokeWidth="2"/>{p.equipment&&<path d={p.equipment} stroke="var(--muted)" strokeWidth="4" fill="none"/>}<g stroke="var(--green-dark)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none"><circle cx={p.head[0]} cy={p.head[1]} r="15" strokeWidth="7"/>{[p.body,p.arm,p.leg,p.arm2,p.leg2].filter((a):a is number[]=>Boolean(a)).map((a,i)=><polyline key={i} points={line(a)}/>)}</g></svg><div className="segmented"><button type="button" className={phase===0?'active':''} onClick={()=>{setPlaying(false);setPhase(0)}}>{zh?'起始姿势':'Start position'}</button><button type="button" className={phase===1?'active':''} onClick={()=>{setPlaying(false);setPhase(1)}}>{zh?'动作姿势':'Movement position'}</button><button type="button" aria-pressed={playing} onClick={()=>setPlaying(v=>!v)}>{playing?(zh?'暂停':'Pause'):(zh?'播放':'Play')}</button></div><small>{zh?'原创简化双阶段示意，并非完整视频或个性化动作评估。请结合下方动作要点。':'Original two-stage schematic, not a full video or personalized form assessment. Follow the written cues below.'}</small></div>
}
