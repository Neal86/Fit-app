import { isNativeApp } from '../native'
interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{outcome:'accepted'|'dismissed'}>
}
type PwaState = {canInstall:boolean; installed:boolean; online:boolean; ready:boolean; update:boolean; unavailable:boolean}
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone)
let state:PwaState = {canInstall:false,installed:standalone(),online:navigator.onLine,ready:false,update:false,unavailable:false}
const listeners = new Set<() => void>()
let deferred:InstallPrompt|undefined
let registration:ServiceWorkerRegistration|undefined
let initialized = false
let reloadRequested = false
let lastCheck = 0
const update = (next:Partial<PwaState>) => {state={...state,...next}; listeners.forEach(listener=>listener())}
export const pwaSnapshot = () => state
export const subscribePwa = (listener:()=>void) => {listeners.add(listener);return ()=>{listeners.delete(listener)}}
export function initPwa() {
  if (initialized || isNativeApp()) return
  initialized=true
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault(); deferred=event as InstallPrompt; update({canInstall:true})
  })
  window.addEventListener('appinstalled',()=>{deferred=undefined;update({installed:true,canInstall:false})})
  window.matchMedia('(display-mode: standalone)').addEventListener('change',()=>update({installed:standalone()}))
  window.addEventListener('online',()=>update({online:true}))
  window.addEventListener('offline',()=>update({online:false}))
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.isSecureContext) {update({unavailable:true});return}
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    update({ready:true,update:false})
    if(reloadRequested)window.location.reload()
  })
  void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
    registration=reg
    const inspect=()=>{
      if(reg.waiting&&navigator.serviceWorker.controller)update({update:true})
      if(reg.active)update({ready:true})
    }
    inspect()
    reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',inspect))
    void navigator.serviceWorker.ready.then(()=>update({ready:true}))
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden&&navigator.onLine&&Date.now()-lastCheck>60000){lastCheck=Date.now();void reg.update().catch(()=>undefined)}
    })
  }).catch(()=>update({unavailable:true}))
}
export async function promptInstall() {
  const prompt=deferred
  if(!prompt)return false
  deferred=undefined;update({canInstall:false})
  try {await prompt.prompt();const result=await prompt.userChoice;return result.outcome==='accepted'}catch{return false}
}
export function applyPwaUpdate(){
  if(!registration?.waiting)return
  reloadRequested=true;registration.waiting.postMessage({type:'SKIP_WAITING'})
}
