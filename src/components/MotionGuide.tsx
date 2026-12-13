import { useState } from 'react'
import { useI18n } from '../i18n'
type Pose={head:[number,number];body:number[];arm:number[];leg:number[]}
const stand:Pose={head:[110,35],body:[110,53,110,111],arm:[110,62,89,88,89,115],leg:[110,111,110,151,110,190,136,190]}
const squat:Pose={head:[132,69],body:[125,86,91,127],arm:[122,88,145,107,170,107],leg:[91,127,142,145,126,190,152,190]}
const pushupHigh:Pose={head:[168,89],body:[150,101,93,122],arm:[150,101,151,145,151,183],leg:[93,122,48,153,25,183,45,183]}
const pushupLow:Pose={head:[171,137],body:[151,143,92,153],arm:[151,143,125,160,151,183],leg:[92,153,45,169,25,183,45,183]}
const curlLow:Pose={...stand,arm:[110,62,89,90,90,126]}
const curlHigh:Pose={...stand,arm:[110,62,89,90,118,72]}
const plank:Pose={head:[168,127],body:[150,140,93,151],arm:[150,140,150,183,180,183],leg:[93,151,48,171,25,183,45,183]}
const poses:Record<string,[Pose,Pose]>={'bw-squat':[stand,squat],'goblet-squat':[stand,squat],'pushup':[pushupHigh,pushupLow],'db-curl':[curlLow,curlHigh],'plank':[plank,plank]}
export function MotionGuide({id}:{id:string}){
 const {lang}=useI18n();const zh=lang==='zh';const [phase,setPhase]=useState(0)
 const pair=poses[id.replace(/-\d+$/,'')];if(!pair)return null
 const p=pair[phase]
 const line=(a:number[])=>a.reduce((s,n,i)=>s+(i%2===0?(i?' ':'')+n+',':n),'')
 return <div className="motion-guide"><svg viewBox="0 0 220 210" role="img" aria-label={zh?'简化动作姿势示意':'Simplified exercise pose illustration'}><path d="M12 191 H208" stroke="var(--line)" strokeWidth="2"/><g stroke="var(--green-dark)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none"><circle cx={p.head[0]} cy={p.head[1]} r="15" strokeWidth="7"/>{[p.body,p.arm,p.leg].map((a,i)=><polyline key={i} points={line(a)}/>)}</g></svg><div className="segmented"><button className={phase===0?'active':''} onClick={()=>setPhase(0)}>{zh?'起始姿势':'Start position'}</button><button className={phase===1?'active':''} onClick={()=>setPhase(1)}>{zh?'动作姿势':'Movement position'}</button></div><small>{zh?'原创简化示意，并非完整视频。请结合下方动作要点。':'Original schematic, not a full video. Follow the written cues below.'}</small></div>
}
