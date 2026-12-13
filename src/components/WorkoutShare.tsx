import { useEffect,useState } from 'react'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Modal } from './ui'
import { shareGoalCard,downloadCard } from '../lib/goalCard'
import { publicAppUrl } from '../lib/share'
import { api } from '../lib/api'
import QRCode from 'qrcode'
import type { WorkoutLog } from '../types'
export function WorkoutShare({log,title,onClose}:{log:WorkoutLog;title:string;onClose:()=>void}){
 const {lang}=useI18n();const zh=lang==='zh';const {session}=useStore()
 const [theme,setTheme]=useState('forest'),[story,setStory]=useState(false),[details,setDetails]=useState(false),[showTitle,setShowTitle]=useState(false),[invite,setInvite]=useState(publicAppUrl),[result,setResult]=useState<{blob:Blob;url:string;key:string}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const key=JSON.stringify([theme,story,details,showTitle,invite,log.id,title,lang])
 useEffect(()=>{let live=true;if(session)void api.social(session.token).then(x=>{if(live&&x.inviteCode)setInvite(publicAppUrl+'/?ref='+encodeURIComponent(x.inviteCode))}).catch(()=>undefined);return()=>{live=false}},[session])
 useEffect(()=>{let live=true,url='';const run=async()=>{
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=story?1920:1350
 const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable')
 const bg=c.createLinearGradient(0,0,1080,canvas.height);bg.addColorStop(0,theme==='forest'?'#123c35':'#24304d');bg.addColorStop(1,'#101724');c.fillStyle=bg;c.fillRect(0,0,1080,canvas.height)
 const text=(s:string,y:number,size:number,color='#fff')=>{c.fillStyle=color;c.font='700 '+size+'px system-ui,sans-serif';c.fillText(s,80,y,920)}
 text('OkiFit',125,48,'#a3ebc2');text(zh?'训练已完成':'WORKOUT COMPLETE',270,52);if(showTitle)text(title,405,70)
 text(log.duration+' '+(zh?'分钟':'MIN'),570,120,'#a3ebc2')
 if(details){text((log.sets?.length??0)+' '+(zh?'组':'SETS'),735,70);text(log.completedExerciseIds.length+' '+(zh?'个动作':'EXERCISES'),835,56)}
 text(zh?'坚持每一天':'One session at a time.',canvas.height-390,38)
 const qr=new Image();qr.src=await QRCode.toDataURL(invite,{width:180,margin:2});await qr.decode();c.drawImage(qr,820,canvas.height-250,180,180)
 text(zh?'扫码一起开始':'Scan to join me',canvas.height-160,34,'#a3ebc2')
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export failed')),'image/png'))
 if(live){url=URL.createObjectURL(blob);setResult({blob,url,key})}
 };void run().catch(()=>{if(live)setError(zh?'图片生成失败':'Image generation failed')});return()=>{live=false;if(url)URL.revokeObjectURL(url)}},[key,theme,story,details,showTitle,invite,log,title,zh])
 const ready=result?.key===key
 return <Modal title={zh?'训练分享卡':'Workout share card'} onClose={onClose}><div className="share-controls"><label>{zh?'模板':'Theme'}<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="forest">{zh?'森林绿':'Forest'}</option><option value="midnight">{zh?'午夜蓝':'Midnight'}</option></select></label><label><input type="checkbox" checked={story} onChange={e=>setStory(e.target.checked)}/>{zh?'竖屏故事':'Story format'}</label><label><input type="checkbox" checked={details} onChange={e=>setDetails(e.target.checked)}/>{zh?'公开组数和动作数':'Include sets and exercises'}</label><label><input type="checkbox" checked={showTitle} onChange={e=>setShowTitle(e.target.checked)}/>{zh?'公开训练名称（可能含自定义内容）':'Include custom workout title'}</label></div>{ready&&<img className="workout-share-preview" src={result.url} alt={zh?'分享预览':'Share preview'}/>}<p className="form-note">{zh?'默认不显示体重、真实姓名或健康信息。请预览后再分享。':'Weight, real name and health information are excluded. Review before sharing.'}</p>{error&&<p role="alert">{error}</p>}<div className="modal-actions"><button className="secondary-button" disabled={!ready} onClick={()=>result&&downloadCard(result.blob)}>{zh?'下载图片':'Download image'}</button><button className="primary-button" disabled={!ready||busy} onClick={()=>{if(!result)return;setBusy(true);void shareGoalCard(result.blob,invite,showTitle?title:(zh?'训练已完成':'Workout complete')).catch(()=>setError(zh?'分享失败，请下载图片':'Sharing failed; download the image instead')).finally(()=>setBusy(false))}}>{zh?'系统分享':'Share image'}</button></div></Modal>
}
