import { moneyReport } from './operations.mjs'
// Only server-configured, explicitly owned origins are probed; never accept a URL from a request.
const catalog = [
 ['okimonkey','Okimonkey Studio','https://okimonkey.com'],
 ['omimonkey','OmiMonkey','https://omimonkey.com'],
 ['reelguard','ReelGuard','https://reel.okimonkey.com'],
 ['mugtell','Mugtell','https://mugtell.com'],
 ['fanlumio','FanLumio','https://fanlumio.com'],
 ['giftelvo','Giftelvo','https://giftelvo.com'],
 ['lucas','Lucas','https://lucasmcp.com'],
 ['loopora','Loopora','https://getloopora.com'],
 ['easyec','EasyEC','https://easyec.app'],
]
export const metrics = db => ({users:db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
 active30d:db.prepare('SELECT COUNT(*) AS n FROM users WHERE last_seen>?').get(Date.now()-30*86400000).n,
 pro:db.prepare('SELECT COUNT(*) AS n FROM users WHERE pro_until>?').get(Date.now()).n,
 money:moneyReport(db)})
let cached, pending
export async function studioOverview(db) {
 if(cached && Date.now()-cached.checkedAt<60000)return {...cached,apps:[{id:'okifit',name:'OkiFit',url:'https://okifit.okimonkey.com',status:'online',metrics:metrics(db)},...cached.apps]}
 if(pending)await pending
 else {
  pending=(async()=>{
   let connectors={}
   try {connectors=JSON.parse(process.env.STUDIO_CONNECTORS_JSON||'{}')}catch{/* Invalid configuration exposes no data. */}
   const apps=await Promise.all(catalog.map(async([id,name,url])=>{
    const row={id,name,url,status:'unreachable',metrics:null}
    try {
     const r=await fetch(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(4000)})
     row.status=r.status<400?'online':`HTTP ${r.status}`
    }catch{/* Status shown explicitly, not interpreted as zero users. */}
    const token=connectors[id]?.token
    if(typeof token==='string' && token.length>=32){
     try{
      const r=await fetch(`${url}/api/studio/metrics`,{headers:{Authorization:`Bearer ${token}`},redirect:'error',signal:AbortSignal.timeout(4000)})
      if(!r.ok)throw Error('Unavailable')
      const text=await r.text();if(text.length>16384)throw Error('Too large')
      const value=JSON.parse(text)
      if(!['users','active30d','pro'].every(k=>Number.isSafeInteger(value[k])&&value[k]>=0))throw Error('Invalid metrics')
      row.metrics={users:value.users,active30d:value.active30d,pro:value.pro}
     }catch{row.metricsError='Adapter unavailable'}
    }
    return row
   }))
   cached={checkedAt:Date.now(),apps}
  })().finally(()=>{pending=undefined})
  await pending
 }
 return {...cached,apps:[{id:'okifit',name:'OkiFit',url:'https://okifit.okimonkey.com',status:'online',metrics:metrics(db)},...cached.apps]}
}
