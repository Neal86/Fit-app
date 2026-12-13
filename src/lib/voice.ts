import { Capacitor,registerPlugin,type PluginListenerHandle } from '@capacitor/core'
export const studioActions=registerPlugin<{speak(options:{text:string;lang:string}):Promise<void>;stop():Promise<void>;consumeRoute():Promise<{route?:string}>;addListener(name:'widgetRoute',fn:(event:{route:string})=>void):Promise<PluginListenerHandle>}>('StudioActions')
const android=()=>Capacitor.getPlatform()==='android'
export const voiceAvailable=()=>android()||'speechSynthesis' in window
export async function speakCue(text:string,lang:string){
 if(android()){await studioActions.speak({text,lang});return}
 if(!('speechSynthesis' in window))throw Error('Voice unavailable')
 const u=new SpeechSynthesisUtterance(text);u.lang=lang;window.speechSynthesis.cancel();window.speechSynthesis.speak(u)
}
export function stopCue(){if(android())void studioActions.stop().catch(()=>undefined);else if('speechSynthesis' in window)window.speechSynthesis.cancel()}
