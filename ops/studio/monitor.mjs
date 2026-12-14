import {createHash} from 'node:crypto';
const sources={
 okifit:['users.last_seen','payment_receipts.paid_at / payment_refunds.updated_at','签名 Stripe 回调，退款按更新日累计'],
 omimonkey:['users.last_seen_at（排除已删除）','purchases.paid_at','已付及已退款购买，含零元试用'],
 reelguard:['runs.state.last / created，按 account 去重','未保存历史实付','含匿名账户'],
 mugtell:['sessions.last_seen_at，按未删除用户去重','orders.paid_at，test_mode=0','仅真实充值，不含订阅和分成'],
 giftelvo:['未提供活跃事件','order.created_at / payment_collections','按订单创建日，客户含访客，最多扫描 1000 单'],
 lucas:['users.last_login_at 或 usage_daily.day 有操作或请求','未接入实收','含试用及欠费宽限权益']
};
export const monitored=Object.keys(sources);
export function readers(raw,connectors){
 const map=new Map();
 const blocked=new Set(Object.values(connectors).map(x=>digest(x.token)));
 const config=JSON.parse(raw||'{}');
 for(const [id,value] of Object.entries(config)){
  if(!sources.hasOwnProperty(id)||!/^[a-f0-9]{64}$/.test(value)||typeof value!=='string'||blocked.has(value)||map.has(value))throw Error('Invalid reader configuration');
  map.set(value,id);
 }
 return map;
}
const digest=s=>createHash('sha256').update(s).digest('hex');
export function reader(map,header){
 const m=/^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(header||'');
 return m?map.get(digest(m[1])):undefined;
}
export function annotate(row,db){
 const source=sources[row.id];
 if(!source)return row;
 const m=row.metrics;
 row.trace={activity:source[0],payments:source[1],basis:source[2],ads:m?.ads?.source||'未提供广告事件',windowDays:30};
 const issues=[];
 if(row.status!=='online')issues.push('站点不可达');
 if(row.connection!=='connected')issues.push('统计采集失败');
 if(m){
  if(m.active30d===null)issues.push('缺活跃口径');
  if(m.active30d>m.users||m.pro>m.users)issues.push('人数异常');
  if(!m.ads)issues.push('缺广告事件');
  if(['lucas','reelguard'].includes(row.id))issues.push('缺实收来源');
  else if(!m.money.length)issues.push('无金额样本');
  if(m.ads?.clicks>m.ads?.impressions)issues.push('广告点击超过展示');
 }
 const state=JSON.stringify(issues);
 const old=db.prepare('SELECT state FROM studio_alerts WHERE app=? ORDER BY id DESC LIMIT 1').get(row.id);
 if(old?.state!==state&&(old||issues.length)){
  db.prepare('INSERT INTO studio_alerts(app,state,ts) VALUES(?,?,?)').run(row.id,state,row.checkedAt);
  db.prepare('DELETE FROM studio_alerts WHERE app=? AND id NOT IN (SELECT id FROM studio_alerts WHERE app=? ORDER BY id DESC LIMIT 100)').run(row.id,row.id);
 }
 row.alerts=issues;
 row.history=db.prepare('SELECT state,ts FROM studio_alerts WHERE app=? ORDER BY id DESC LIMIT 10').all(row.id).map(x=>({ts:x.ts,issues:JSON.parse(x.state)}));
 return row;
}
