import QRCode from 'qrcode'
import { Capacitor } from '@capacitor/core'
import { cardLines, type CardOptions, type GoalResult } from './goals'
import { translate, type Lang } from '../i18n'

const loadImage = (url: string) => new Promise<HTMLImageElement>((resolve,reject) => { const img = new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Image unavailable'));img.src=url })
export async function renderGoalCard(result: GoalResult, options: CardOptions, zhOrLang: boolean | Lang, url: string, imperial: boolean): Promise<Blob> {
  const l: Lang = typeof zhOrLang === 'boolean' ? (zhOrLang ? 'zh' : 'en') : zhOrLang
  const lines = cardLines(result,options,zhOrLang,imperial)
  const canvas = document.createElement('canvas');canvas.width=1080;canvas.height=1350
  const ctx=canvas.getContext('2d');if(!ctx) throw new Error('Canvas unavailable')
  const gradient=ctx.createLinearGradient(0,0,1080,1350);gradient.addColorStop(0,'#10182b');gradient.addColorStop(1,'#2448f5');ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,1350)
  const text=(s:string,y:number,size:number,color='#f4f7f5')=>{ctx.fillStyle=color;ctx.font=`600 ${size}px system-ui, sans-serif`;ctx.fillText(s,72,y,936)}
  text('OkiFit',100,38,'#ccfa63');text(translate(l,'PROGRESS WORTH CELEBRATING'),170,24,'#b7c5c7')
  text(lines.title,290,56);text(lines.detail,390,64,'#ccfa63')
  if(lines.elapsed) text(lines.elapsed,450,30)
  if(options.photo) {
    const img=await loadImage(options.photo)
    const scale=Math.max(936/img.width,340/img.height),w=img.width*scale,h=img.height*scale
    ctx.save();ctx.beginPath();ctx.rect(72,500,936,340);ctx.clip();ctx.drawImage(img,72+(936-w)/2,500+(340-h)/2,w,h);ctx.restore()
  }
  if(options.values && options.chart && result.points.length) {
    const values=[result.goal.start,...result.points.map(p=>p.value)],min=Math.min(...values),max=Math.max(...values)
    const top=options.photo?880:560, height=options.photo?120:300
    ctx.strokeStyle='#ccfa63';ctx.lineWidth=7;ctx.beginPath()
    values.forEach((v,i)=>{const x=84+i/(values.length-1)*912,y=top+height-(v-min)/(max-min||1)*height;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.stroke()
    text(translate(l,'Logged trend (record order)'),top+height+38,22,'#b7c5c7')
  } else if(!options.photo) { text(translate(l,'Showing up for myself, one day at a time.'),680,34,'#b7c5c7') }
  if(lines.source) text(lines.source,1080,21,'#b7c5c7')
  const qr=await QRCode.toDataURL(url,{width:180,margin:2,errorCorrectionLevel:'M'})
  ctx.drawImage(await loadImage(qr),828,1130,180,180)
  text(translate(l,'Scan to start your journey'),1190,32)
  text('okifit.okimonkey.com',1250,26,'#b7c5c7')
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Export failed')),'image/png'))
}
export function downloadCard(blob: Blob) {
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='okifit-goal.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export async function shareGoalCard(blob: Blob, url: string, text: string): Promise<'shared'|'downloaded'|'cancelled'> {
  try {
    if(Capacitor.isNativePlatform()) {
      const { Filesystem, Directory }=await import('@capacitor/filesystem')
      const { Share }=await import('@capacitor/share')
      const base64=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob)})
      const path=`okifit-goal-${Date.now()}.png`
      const file=await Filesystem.writeFile({path,data:base64,directory:Directory.Cache})
      try { await Share.share({title:'OkiFit',text:`${text}\n${url}`,files:[file.uri]});return 'shared' }
      finally { await Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>undefined) }
    }
    const file=new File([blob],'okifit-goal.png',{type:'image/png'})
    if(navigator.canShare?.({files:[file]})) { await navigator.share({title:'OkiFit',text,url,files:[file]});return 'shared' }
    downloadCard(blob);return 'downloaded'
  } catch(e) { if((e as Error).name==='AbortError'||/cancel/i.test((e as Error).message))return 'cancelled';throw e }
}
