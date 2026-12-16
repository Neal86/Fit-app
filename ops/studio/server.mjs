import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash,timingSafeEqual,scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog} from './catalog.mjs';
import {collect,parseConnectors,readReelGuardConversion} from './metrics.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex'),derive=promisify(scrypt);
const equal=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
const origin=new URL(process.env.APP_ORIGIN||'http://localhost:3000').origin,secure=origin.startsWith('https:');
const root=fileURLToPath(new URL('./public/',import.meta.url)),dir=process.env.DATA_DIR||'./studio-data';mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(join(dir,'studio.sqlite'));db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS admin(email TEXT PRIMARY KEY,salt TEXT NOT NULL,password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS snapshots(app TEXT PRIMARY KEY,payload TEXT NOT NULL,ts INTEGER NOT NULL);`);
let connectors={};try{connectors=parseConnectors(process.env.CONNECTORS_JSON,process.env.CONNECTORS_EXTRA_JSON)}catch{console.error('Invalid connector configuration')}
const log=action=>db.prepare('INSERT INTO audit(action,ts) VALUES(?,?)').run(action,Date.now());
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const cookie=(res,token,age=28800)=>res.setHeader('Set-Cookie',`studio_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure?'; Secure':''}`);
const session=req=>{const token=/(?:^|;\s*)studio_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];return token&&db.prepare('SELECT token FROM sessions WHERE token=? AND expires>?').get(hash(token),Date.now())?.token};
async function body(req){let n=0,parts=[];for await(const part of req){n+=part.length;if(n>8192)fail(413,'请求过大');parts.push(part)}try{return JSON.parse(Buffer.concat(parts).toString())}catch{fail(400,'请求格式无效')}}
const rate=new Map();function throttle(req){const k=req.socket.remoteAddress||'local',t=Date.now();let r=rate.get(k);if(!r||t-r.time>900000)rate.set(k,r={time:t,n:0});if(++r.n>20)fail(429,'尝试过多，请 15 分钟后重试');for(const[key,v]of rate)if(t-v.time>900000)rate.delete(key)}
async function passwordHash(pass,salt){return (await derive(pass,salt,64)).toString('hex')}
function validPassword(pass){if(typeof pass!=='string'||pass.length<12||pass.length>200)fail(400,'密码需为 12–200 个字符')}
function issue(res){const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?)').run(hash(token),Date.now()+28800000);cookie(res,token);db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now())}
let running,last=0,rows=[];
async function refresh(){if(running)return running;if(rows.length&&Date.now()-last<60000)return rows;
 running=(async()=>{const output=[];let cursor=0;await Promise.all(Array.from({length:3},async()=>{while(cursor<catalog.length){const app=catalog[cursor++],row=await collect(app,connectors[app.id]?.token);output.push(row);if(row.metrics)db.prepare('INSERT INTO snapshots VALUES(?,?,?) ON CONFLICT(app) DO UPDATE SET payload=excluded.payload,ts=excluded.ts').run(app.id,JSON.stringify(row.metrics),row.checkedAt);else{const old=db.prepare('SELECT payload,ts FROM snapshots WHERE app=?').get(app.id);if(old){row.previousMetrics=JSON.parse(old.payload);row.previousAt=old.ts}}}}));rows=output.sort((a,b)=>catalog.findIndex(x=>x.id===a.id)-catalog.findIndex(x=>x.id===b.id));last=Date.now();return rows})().finally(()=>{running=null});return running;
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
 try{const url=new URL(req.url,'http://local'),p=url.pathname;
 if(p==='/healthz'&&req.method==='GET'){db.prepare('SELECT 1').get();return json(res,200,{ok:true})}
 if(p.startsWith('/api/')){
  if(req.method!=='GET'&&(req.headers.origin!==origin||req.headers['x-studio-request']!=='1'))fail(403,'请求来源无效');
  const admin=db.prepare('SELECT * FROM admin LIMIT 1').get();
  if(p==='/api/session'&&req.method==='GET')return json(res,200,{signedIn:!!session(req),setup:!admin});
  if(p==='/api/setup'&&req.method==='POST'){
   throttle(req);if(admin)fail(409,'后台已完成初始化');const b=await body(req),boot=process.env.BOOTSTRAP_TOKEN;
   if(!boot||boot.length<32||typeof b.token!=='string'||!equal(hash(b.token),hash(boot)))fail(403,'初始化链接无效');validPassword(b.password);
   const salt=randomBytes(16).toString('hex'),pw=await passwordHash(b.password,salt);
   if(db.prepare('SELECT 1 FROM admin').get())fail(409,'后台已完成初始化');
   db.prepare('INSERT INTO admin VALUES(?,?,?)').run((process.env.ADMIN_EMAIL||'mrwanghp668@gmail.com').toLowerCase(),salt,pw);log('admin.setup');issue(res);return json(res,201,{ok:true});
  }
  if(p==='/api/login'&&req.method==='POST'){
   throttle(req);const b=await body(req);if(typeof b.password!=='string'||b.password.length>200)fail(400,'登录信息无效');
   const derived=await passwordHash(b.password,admin?.salt||'unconfigured');
   if(!admin||String(b.email).toLowerCase()!==admin.email||!equal(derived,admin.password)){log('login.failed');fail(401,'邮箱或密码错误')}
   issue(res);log('login.success');return json(res,200,{ok:true});
  }
  const sid=session(req);if(!sid)fail(401,'请先登录');
  if(p==='/api/logout'&&req.method==='POST'){db.prepare('DELETE FROM sessions WHERE token=?').run(sid);cookie(res,'',0);return json(res,200,{ok:true})}
  if(p==='/api/password'&&req.method==='POST'){
   throttle(req);const b=await body(req);validPassword(b.password);if(typeof b.old!=='string'||b.old.length>200||!equal(await passwordHash(b.old,admin.salt),admin.password))fail(403,'原密码错误');
   const salt=randomBytes(16).toString('hex'),pw=await passwordHash(b.password,salt);db.prepare('UPDATE admin SET salt=?,password=?').run(salt,pw);db.exec('DELETE FROM sessions');issue(res);log('password.changed');return json(res,200,{ok:true});
  }
  if(p==='/api/apps'&&req.method==='GET')return json(res,200,{apps:await refresh(),updatedAt:last,refreshSeconds:60});
  if(p==='/api/apps/reelguard/conversion'&&req.method==='GET'){
   const app=catalog.find(entry=>entry.id==='reelguard');
   const conversion=await readReelGuardConversion(app,connectors.reelguard?.token).catch(()=>null);
   if(!conversion)fail(503,'ReelGuard 转化数据暂不可用');
   return json(res,200,{conversion});
  }
  if(p==='/api/audit'&&req.method==='GET')return json(res,200,db.prepare('SELECT action,ts FROM audit ORDER BY id DESC LIMIT 50').all());
  fail(404,'接口不存在');
 }
 if(req.method!=='GET'&&req.method!=='HEAD')fail(405,'不支持此方法');
 const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};if(!files[p])fail(404,'页面不存在');
 res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(readFileSync(join(root,files[p])));
 }catch(e){json(res,e.status||500,{error:e.status?e.message:'暂时无法完成，请稍后重试'})}
});
server.requestTimeout=15000;server.headersTimeout=10000;
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('Studio admin ready'));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0)}));
