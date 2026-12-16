const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
export function normalizeMetrics(value){
 if(!value||typeof value!=='object')throw Error('Invalid response');
 const users=count(value.users),active30d=count(value.active30d),pro=count(value.pro);
 if(users===null)throw Error('Missing user count');
 const money=Array.isArray(value.money?.currencies)?value.money.currencies.filter(c=>/^[a-z]{3}$/i.test(c.currency)&&count(c.gross)!==null).map(c=>({currency:c.currency.toUpperCase(),gross:c.gross,refunds:count(c.refunds),invoices:count(c.invoices)})):[];
 return {users,active30d,pro,money,moneyNote:String(value.money?.note||'').slice(0,600),notes:Array.isArray(value.notes)?value.notes.slice(0,10).map(x=>String(x).slice(0,300)):[],collectedSince:count(value.money?.since)};
}
export async function readJsonBounded(response,max=262144){
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 const reader=response.body.getReader();let total=0;const chunks=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>max)throw Error('Response too large');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function publicApp(app){return {id:app.id,name:app.name,url:app.url,kind:app.kind,note:app.note||null,admin:app.admin?app.url+app.admin:null}}
export function normalizeReelGuardConversion(value){
 if(value?.source!=='studio_reelguard'||value.windowDays!==30)return null;
 const arrivals=count(value.arrivals),firstWave=count(value.firstWave),firstPurchase=count(value.firstPurchase);
 if(arrivals===null||firstWave===null||firstPurchase===null||firstWave>arrivals||firstPurchase>arrivals)return null;
 return {windowDays:30,arrivals,firstWave,firstPurchase};
}
async function readAppMetrics(app,token,fetcher){
 const response=await fetcher(app.metricsUrl||app.url+app.path,{headers:{Authorization:`Bearer ${token}`},redirect:'error',signal:AbortSignal.timeout(6000)});
 return readJsonBounded(response);
}
export async function readReelGuardConversion(app,token,fetcher=fetch){
 if(app?.id!=='reelguard'||!app.path||typeof token!=='string'||token.length<32)return null;
 return normalizeReelGuardConversion((await readAppMetrics(app,token,fetcher)).conversion);
}
export async function collect(app,token,fetcher=fetch){
 const row={...publicApp(app),checkedAt:Date.now(),status:'unreachable',metrics:null,connection:app.path?'not_configured':'not_applicable'};
 try{let r=await fetcher(app.url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(5000)});if([404,405,501].includes(r.status)){await r.body?.cancel();r=await fetcher(app.url,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(5000)})}row.status=r.status<400?'online':`HTTP ${r.status}`;await r.body?.cancel()}catch{/* Display unavailable explicitly. */}
 if(!app.path||typeof token!=='string'||token.length<32)return row;
 row.connection='error';
 try{
  row.metrics=normalizeMetrics(await readAppMetrics(app,token,fetcher));row.connection='connected';
 }catch(e){row.error=/^HTTP \d{3}$/.test(e.message)?e.message:'数据接口不可用，请检查接入配置'}
 return row;
}

export function parseConnectors(base,extra){
 const result=Object.create(null);
 for(const raw of [base,extra]){
  if(!raw)continue;
  let value;try{value=JSON.parse(raw)}catch{throw Error('Invalid connector configuration')}
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid connector configuration');
  for(const [id,config] of Object.entries(value))if(/^[a-z0-9-]+$/.test(id)&&typeof config?.token==='string'&&config.token.length>=32)result[id]={token:config.token};
 }
 return result;
}
