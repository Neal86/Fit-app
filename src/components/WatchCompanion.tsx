import { useEffect } from 'react'
import { Capacitor,registerPlugin,type PluginListenerHandle } from '@capacitor/core'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { Toggle } from './ui'
import { applyWatchCommand,type WatchCommand } from '../lib/watch'
const plugin=registerPlugin<{publishWorkout(payload:Record<string,unknown>):Promise<void>;addListener(event:'completeSet',callback:(cmd:WatchCommand)=>void):Promise<PluginListenerHandle>;addListener(event:'watchReady',callback:()=>void):Promise<PluginListenerHandle>}>('StudioAppleActions')
const supported=()=>Capacitor.getPlatform()==='ios'&&Capacitor.isPluginAvailable('StudioAppleActions')
export function WatchBridge(){
 const {state,update}=useStore();const {exName}=useI18n();const enabled=state.preferences.watchCompanion===true
 const active=state.activeSession
 useEffect(()=>{
  if(!supported())return
  let alive=true,sub:PluginListenerHandle|undefined
  void plugin.addListener('completeSet',cmd=>{if(alive)update(s=>{if(!s.preferences.watchCompanion)return s;const next=applyWatchCommand(s.activeSession,cmd);return next===s.activeSession?s:{...s,activeSession:next}})}).then(h=>{if(alive)sub=h;else void h.remove()}).catch(()=>undefined)
  return()=>{alive=false;void sub?.remove()}
 },[update])
 useEffect(()=>{
  if(!supported())return
  const publish=()=>{
   const next=active?.sets.find(s=>!s.done),exercise=active?.workoutSnapshot?.exercises.find(e=>e.id===next?.exerciseId)
   const payload=enabled&&active&&!active.pausedAt&&next&&exercise?{active:true,sessionKey:String(active.startedAt),exercise:exName(exercise.id,exercise.name),exerciseId:next.exerciseId,setIndex:next.setIndex,done:active.sets.filter(s=>s.done).length,total:active.sets.length,restEndsAt:active.restEndsAt??0}:{active:false}
   void plugin.publishWorkout(payload).catch(()=>undefined)
  }
  publish();let alive=true,sub:PluginListenerHandle|undefined
  void plugin.addListener('watchReady',()=>{if(alive)publish()}).then(h=>{if(alive)sub=h;else void h.remove()}).catch(()=>undefined)
  const timer=window.setInterval(publish,10000)
  return()=>{alive=false;clearInterval(timer);void sub?.remove()}
 },[enabled,active,exName])
 return null
}
export function WatchSettings(){
 const {state,update}=useStore();const {lang}=useI18n();const zh=lang==='zh'
 if(!supported())return null
 return <section className="panel"><h2>Apple Watch</h2><Toggle label={zh?'启用手表训练控制':'Enable Watch workout controls'} hint={zh?'发送当前动作、组数和休息计时到已配对的手表；不读取手表健康数据。':'Send current exercise, sets and rest timer to your paired Watch; no health data read.'} checked={state.preferences.watchCompanion===true} onChange={v=>update(s=>({...s,preferences:{...s.preferences,watchCompanion:v}}))}/></section>
}
