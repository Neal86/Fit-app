import { App } from '@capacitor/app'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Capacitor,type PluginListenerHandle } from '@capacitor/core'
import { studioActions } from '../lib/voice'
export function WidgetRoutes(){
 const navigate=useNavigate()
 useEffect(()=>{
  if(Capacitor.getPlatform()==='ios'){
   let live=true,handle:PluginListenerHandle|undefined
   const open=(url?:string)=>{if(!live||!url)return;const routes:Record<string,string>={'okifit://today':'/','okifit://train':'/train','okifit://food':'/nutrition'};const route=routes[url.replace(/\/$/,'')];if(route)navigate(route)}
   void App.addListener('appUrlOpen',({url})=>open(url)).then(h=>{if(live)handle=h;else void h.remove()}).catch(()=>undefined)
   void App.getLaunchUrl().then(event=>open(event?.url)).catch(()=>undefined)
   return()=>{live=false;void handle?.remove()}
  }
  if(Capacitor.getPlatform()!=='android')return
  let live=true,listener:PluginListenerHandle|undefined
  const apply=(route?:string)=>{if(live&&route&&['/','/train','/nutrition'].includes(route))navigate(route)}
  void studioActions.addListener('widgetRoute',({route})=>apply(route)).then(h=>{if(live)listener=h;else void h.remove()}).catch(()=>undefined)
  void studioActions.consumeRoute().then(({route})=>apply(route)).catch(()=>undefined)
  return()=>{live=false;void listener?.remove()}
 },[navigate])
 return null
}
