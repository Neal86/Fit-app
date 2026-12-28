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
 const {t,lang}=useI18n();const {session}=useStore()
 const [theme,setTheme]=useState('forest'),[story,setStory]=useState(false),[details,setDetails]=useState(false),[showTitle,setShowTitle]=useState(false),[invite,setInvite]=useState(publicAppUrl),[result,setResult]=useState<{blob:Blob;url:string;key:string}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const key=JSON.stringify([theme,story,details,showTitle,invite,log.id,title,lang])
 useEffect(()=>{let live=true;if(session)void api.social(session.token).then(x=>{if(live&&x.inviteCode)setInvite(publicAppUrl+'/?ref='+encodeURIComponent(x.inviteCode))}).catch(()=>undefined);return()=>{live=false}},[session])
 useEffect(()=>{let live=true,url='';const run=async()=>{
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=story?1920:1350
 const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable')
 const bg=c.createLinearGradient(0,0,1080,canvas.height);bg.addColorStop(0,theme==='forest'?'#123c35':'#24304d');bg.addColorStop(1,'#101724');c.fillStyle=bg;c.fillRect(0,0,1080,canvas.height)
 const text=(s:string,y:number,size:number,color='#fff')=>{c.fillStyle=color;c.font='700 '+size+'px system-ui,sans-serif';c.fillText(s,80,y,920)}
 text('OkiFit',125,48,'#a3ebc2');text(t('WORKOUT COMPLETE'),270,52);if(showTitle)text(title,405,70)
 text(log.duration+' '+t('MIN'),570,120,'#a3ebc2')
 if(details){text((log.sets?.length??0)+' '+t('SETS'),735,70);text(log.completedExerciseIds.length+' '+t('EXERCISES'),835,56)}
 text(t('One session at a time.'),canvas.height-390,38)
 const qr=new Image();qr.src=await QRCode.toDataURL(invite,{width:180,margin:2});await qr.decode();c.drawImage(qr,820,canvas.height-250,180,180)
 text(t('Scan to join me'),canvas.height-160,34,'#a3ebc2')
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image export failed')),'image/png'))
 if(live){url=URL.createObjectURL(blob);setResult({blob,url,key})}
 };void run().catch(()=>{if(live)setError(t('Image generation failed'))});return()=>{live=false;if(url)URL.revokeObjectURL(url)}},[key,theme,story,details,showTitle,invite,log,title,lang,t])
 const ready=result?.key===key
 return <Modal title={t('Workout share card')} onClose={onClose}><div className="share-controls"><label>{t('Theme')}<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="forest">{t('Forest')}</option><option value="midnight">{t('Midnight')}</option></select></label><label><input type="checkbox" checked={story} onChange={e=>setStory(e.target.checked)}/>{t('Story format')}</label><label><input type="checkbox" checked={details} onChange={e=>setDetails(e.target.checked)}/>{t('Include sets and exercises')}</label><label><input type="checkbox" checked={showTitle} onChange={e=>setShowTitle(e.target.checked)}/>{t('Include custom workout title')}</label></div>{ready&&<img className="workout-share-preview" src={result.url} alt={t('Share preview')}/>}<p className="form-note">{t('Weight, real name and health information are excluded. Review before sharing.')}</p>{error&&<p role="alert">{error}</p>}<div className="modal-actions"><button className="secondary-button" disabled={!ready} onClick={()=>result&&downloadCard(result.blob)}>{t('Download image')}</button><button className="primary-button" disabled={!ready||busy} onClick={()=>{if(!result)return;setBusy(true);void shareGoalCard(result.blob,invite,showTitle?title:t('{s}Workout complete', { s: '' })).catch(()=>setError(t('Sharing failed; download the image instead'))).finally(()=>setBusy(false))}}>{t('{w}Share image', { w: '' })}</button></div></Modal>
}
