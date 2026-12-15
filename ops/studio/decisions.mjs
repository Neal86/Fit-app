import {createHash, timingSafeEqual} from 'node:crypto';
const error=(status,message)=>{throw Object.assign(new Error(message),{status})};
const str=(v,max,required=true)=>{if(v==null&&!required)return '';if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))error(400,'字段格式无效');return v.trim()};
const key=(v,max=100)=>{v=str(v,max);if(!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v))error(400,'编号格式无效');return v};
const link=(v,chat=false)=>{v=str(v,900,false);if(!v)return '';let u;try{u=new URL(v)}catch{error(400,'链接格式无效')}if(u.protocol!=='https:'||u.username||u.password||[...u.searchParams.keys()].some(k=>/token|secret|password|code|key|signature/i.test(k))||(chat&&(u.hostname!=='chatgpt.com'||!/^\/(?:g\/[^/]+\/)?c\/[^/]+$/.test(u.pathname))))error(400,'链接不允许');return u.href};
const same=(a,b)=>{const digest=x=>createHash('sha256').update(x).digest();return timingSafeEqual(digest(a),digest(b))};
const parse=row=>row?({...row,options:JSON.parse(row.options)}):null;
export function decisions(db,log){
 db.exec(`CREATE TABLE IF NOT EXISTS decision_requests (
 id INTEGER PRIMARY KEY, project TEXT NOT NULL, task TEXT NOT NULL, blocker_key TEXT NOT NULL,
 kind TEXT NOT NULL, priority TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL,
 impact TEXT NOT NULL, recommendation TEXT NOT NULL, options TEXT NOT NULL,
 action_url TEXT NOT NULL, evidence_url TEXT NOT NULL, conversation_url TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending', choice TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '',
 created_at INTEGER NOT NULL, decided_at INTEGER, delivery_state TEXT NOT NULL DEFAULT 'none',
 delivered_at INTEGER, delivery_evidence TEXT NOT NULL DEFAULT '', source TEXT NOT NULL,
 UNIQUE(project,task,blocker_key));
 CREATE INDEX IF NOT EXISTS decision_state_idx ON decision_requests(state,id);
 CREATE TABLE IF NOT EXISTS decision_events(id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL, action TEXT NOT NULL, actor TEXT NOT NULL, ts INTEGER NOT NULL, detail TEXT NOT NULL);
 `);
 const find=id=>parse(db.prepare('SELECT * FROM decision_requests WHERE id=?').get(id));
 const event=(id,action,actor,detail='')=>{db.prepare('INSERT INTO decision_events(request_id,action,actor,ts,detail) VALUES(?,?,?,?,?)').run(id,action,actor,Date.now(),detail);log('decision.'+action+' #'+id)};
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}};
 function create(b,source){
  if(!b||typeof b!=='object'||Array.isArray(b))error(400,'请求格式无效');
  const project=key(b.project,30).toUpperCase(),task=key(b.task,60).toUpperCase(),blocker=key(b.blocker_key);
  if(!['decision','operation'].includes(b.kind)||!['P0','P1','P2'].includes(b.priority))error(400,'类型或优先级无效');
  const options=b.options??[];if(!Array.isArray(options)||options.length>8||(b.kind==='operation'&&options.length))error(400,'选项无效');
  const clean=options.map(v=>str(v,150));if(new Set(clean).size!==clean.length)error(400,'选项重复');
  const fields=[project,task,blocker,b.kind,b.priority,str(b.title,160),str(b.detail,1500),str(b.impact,600,false),str(b.recommendation,600,false),JSON.stringify(clean),link(b.action_url),link(b.evidence_url),link(b.conversation_url,true)];
  return tx(()=>{const old=db.prepare('SELECT * FROM decision_requests WHERE project=? AND task=? AND blocker_key=?').get(project,task,blocker);
   if(old){const columns=['project','task','blocker_key','kind','priority','title','detail','impact','recommendation','options','action_url','evidence_url','conversation_url'];if(columns.some((c,i)=>old[c]!==fields[i]))error(409,'同一阻塞已有记录；请核实原记录，不可静默改变审批范围');return {request:parse(old),created:false}}
   const id=Number(db.prepare('INSERT INTO decision_requests(project,task,blocker_key,kind,priority,title,detail,impact,recommendation,options,action_url,evidence_url,conversation_url,created_at,source) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...fields,Date.now(),source).lastInsertRowid);
   event(id,'created',source);return {request:find(id),created:true}
  });
 }
 function list(params){const state=params.get('state')||'all',page=Number(params.get('page')||1);if(!['all','pending','approved','rejected','completed'].includes(state)||!Number.isSafeInteger(page)||page<1||page>10000)error(400,'筛选参数无效');const args=state==='all'?[]:[state],where=state==='all'?'':' WHERE state=?';const total=db.prepare('SELECT COUNT(*) AS n FROM decision_requests'+where).get(...args).n;return {requests:db.prepare('SELECT * FROM decision_requests'+where+" ORDER BY CASE WHEN state='pending' THEN 0 ELSE 1 END, CASE priority WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 ELSE 2 END,id DESC LIMIT 50 OFFSET ?").all(...args,(page-1)*50).map(parse),total,page,pending:db.prepare("SELECT COUNT(*) AS n FROM decision_requests WHERE state='pending'").get().n}}
 function decide(id,b){return tx(()=>{const old=find(id);if(!old)error(404,'事项不存在');if(old.state!=='pending')error(409,'事项已处理，请刷新');const choice=str(b?.choice,150,false),reason=str(b?.reason,600,false),action=b?.action;
  if(old.kind==='decision'){if(!['approve','reject'].includes(action)||(action==='approve'&&old.options.length&&!old.options.includes(choice))||(action==='approve'&&!old.options.length&&choice)||(action==='reject'&&choice))error(400,'决策无效')}
  else if(action!=='complete'||choice)error(400,'仅可确认本人已完成此操作');
  const state=action==='approve'?'approved':action==='reject'?'rejected':'completed';
  db.prepare("UPDATE decision_requests SET state=?,choice=?,reason=?,decided_at=?,delivery_state='pending' WHERE id=? AND state='pending'").run(state,choice,reason,Date.now(),id);
  event(id,state,'admin',JSON.stringify({choice,reason}));return find(id);
 })}
 function ack(b){const id=Number(b?.id),conversation=link(b?.conversation_url,true),evidence=link(b?.evidence_url,true);if(!Number.isSafeInteger(id)||id<=0||!conversation||!evidence)error(400,'必须提供已核实的原执行对话及送达证据链接');return tx(()=>{const old=find(id);if(!old||old.state==='pending')error(409,'没有已确认决策');if(!old.conversation_url||conversation!==old.conversation_url||new URL(evidence).pathname!==new URL(conversation).pathname)error(409,'执行对话不匹配或未核实');if(old.delivery_state==='delivered'){if(old.delivery_evidence!==evidence)error(409,'送达记录已存在');return old}
  db.prepare("UPDATE decision_requests SET delivery_state='delivered',delivered_at=?,delivery_evidence=? WHERE id=?").run(Date.now(),evidence,id);event(id,'delivery_reported','monitor',evidence);return find(id);
 })}
 return {
  async monitor(req,res,url,body,json){
   const token=process.env.STUDIO_MONITOR_TOKEN||'',auth=req.headers.authorization||'';
   if(token.length<32||!auth.startsWith('Bearer ')||!same(auth.slice(7),token))error(401,'监工认证失败');
   if(url.pathname==='/api/monitor/requests'&&req.method==='POST'){const r=create(await body(req),'monitor');return json(res,r.created?201:200,r)}
   if(url.pathname==='/api/monitor/decisions'&&req.method==='GET')return json(res,200,{requests:db.prepare("SELECT * FROM decision_requests WHERE delivery_state='pending' ORDER BY id LIMIT 50").all().map(parse)});
   if(url.pathname==='/api/monitor/ack'&&req.method==='POST')return json(res,200,ack(await body(req)));
   error(404,'接口不存在');
  },
  async admin(req,res,url,body,json){
   const p=url.pathname;
   if(p==='/api/decisions'&&req.method==='GET')return json(res,200,list(url.searchParams));
   if(p==='/api/decisions'&&req.method==='POST'){const r=create(await body(req),'admin');return json(res,r.created?201:200,r)}
   const m=/^\/api\/decisions\/(\d+)(?:\/(resolve|events))?$/.exec(p);if(!m)error(404,'接口不存在');
   const id=Number(m[1]);if(!Number.isSafeInteger(id)||!find(id))error(404,'事项不存在');
   if(m[2]==='resolve'&&req.method==='POST')return json(res,200,decide(id,await body(req)));
   if(m[2]==='events'&&req.method==='GET')return json(res,200,{events:db.prepare('SELECT action,actor,ts,detail FROM decision_events WHERE request_id=? ORDER BY id').all(id)});
   if(!m[2]&&req.method==='GET')return json(res,200,find(id));
   error(404,'接口不存在');
  }
 }
}
