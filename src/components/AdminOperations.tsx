import { useEffect, useState } from 'react'
import { api, formatPrice, type AdminStats, type AdminUser, type StudioApp } from '../lib/api'
import { useI18n } from '../i18n'

export function AdminOperations({token,stats}:{token:string;stats:AdminStats}) {
 const {locale}=useI18n(),zh=locale?.startsWith('zh')
 const l=(cn:string,en:string)=>zh?cn:en
 const [users,setUsers]=useState<AdminUser[]>([]),[total,setTotal]=useState(0),[q,setQ]=useState(''),[offset,setOffset]=useState(0)
 const [checks,setChecks]=useState<{name:string;configured:boolean}[]>([]),[apps,setApps]=useState<StudioApp[]>([])
 const [audit,setAudit]=useState<{action:string;target_id:string;ts:number}[]>([])
 const [error,setError]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>{let alive=true
  Promise.all([api.adminUsers(token,q,offset),api.adminLaunch(token),api.adminStudio(token),api.adminAudit(token)]).then(([u,c,s,a])=>{
   if(alive){setUsers(u.items);setTotal(u.total);setChecks(c.checks);setApps(s.apps);setAudit(a.items)}
  }).catch(e=>{if(alive)setError(e.message)})
  return()=>{alive=false}
 },[token,q,offset])
 async function change(user:AdminUser){
  if(!confirm(l(`确认${user.suspended?'恢复':'暂停'} ${user.email} 的登录权限？暂停不会取消订阅。`,`Confirm ${user.suspended?'restoring':'suspending'} login for ${user.email}? Suspension does not cancel billing.`)))return
  setBusy(true);setError('')
  try {await api.adminAccess(token,user.id,!user.suspended);const u=await api.adminUsers(token,q,offset);setUsers(u.items);setAudit((await api.adminAudit(token)).items)}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <>
  {error&&<p role="alert" className="form-note warn">{error}</p>}
  <div className="panel"><h2>{l('上线配置检查','Launch configuration')}</h2>
   <p className="muted">{l('这里只检查配置是否存在，不代表发信、支付、备份恢复或商店审核已经验收通过。','Configuration presence only: email delivery, payments, backup restoration and store approval require separate validation.')}</p>
   <ul className="kv-list">{checks.map(c=><li key={c.name}><span>{c.name}</span><strong>{c.configured?l('已配置','Configured'):l('待完成','Missing')}</strong></li>)}</ul>
  </div>
  <div className="panel"><h2>{l('工作室 · 多 App 总览','Studio · All apps')}</h2>
   <p className="muted">{l('OkiFit 已接入业务数据。其他 App 显示网站可达状态；业务数据需接入各自的只读统计接口，不会显示虚假的零。网站在线不等于功能全部正常。','OkiFit business data is connected. Other apps show website reachability until their read-only metrics adapters are connected. An online website does not imply all features work.')}</p>
   <div className="admin-table-wrap"><table><thead><tr><th>App</th><th>{l('网站状态','Website')}</th><th>{l('用户','Users')}</th><th>{l('30 天活跃','30d active')}</th><th>Pro</th></tr></thead><tbody>{apps.map(a=><tr key={a.id}><td><a href={a.url} target="_blank" rel="noreferrer">{a.name}</a></td><td>{a.status}</td><td>{a.metrics?.users??l('未接入','Not connected')}</td><td>{a.metrics?.active30d??'—'}</td><td>{a.metrics?.pro??'—'}</td></tr>)}</tbody></table></div>
  </div>
  <div className="panel"><h2>{l('真实支付记录 · 最近 30 天','Recorded payments · Last 30 days')}</h2>
   <p className="muted">{l('从本版本启用时开始收集 Stripe 已签名通知；历史交易未回填。退款列是本期有更新的支付累计退款金额，不是本期退款现金流。','Collected from signed Stripe events since this version was enabled; historical transactions are not backfilled. Refunds show cumulative refunds on charges updated in this period, not period cash flow.')} {new Date(stats.money.since).toLocaleDateString(locale)}</p>
   <ul className="kv-list">{stats.money.currencies.map(c=><li key={c.currency}><span>{c.currency.toUpperCase()} · {c.invoices} {l('张账单','invoices')}</span><strong>{formatPrice({currency:c.currency,amount:c.gross})} / {l('累计退款','cumulative refunds')} {formatPrice({currency:c.currency,amount:c.refunds})}</strong></li>)}</ul>
   {!stats.money.currencies.length&&<p>{l('尚无已收集的支付记录','No collected payment records yet')}</p>}
  </div>
  <div className="panel"><h2>{l('邀请与推广转化','Referral & campaign conversion')}</h2>
   <p>{l('邀请注册','Referral sign-ups')}: {stats.growth.referrals} · {l('有收款记录的受邀用户','Referred users with recorded payments')}: {stats.growth.referredPayers}</p>
   <p className="muted">{l('分享次数可在活动统计中查看。推广链接支持 utm_source、utm_medium、utm_campaign；首次来源保留 30 天，并在注册时归因。','Share events appear in activity counts. Campaign links support utm_source, utm_medium and utm_campaign; first-touch attribution is retained for 30 days and applied at registration.')}</p>
   <div className="admin-table-wrap"><table><thead><tr><th>{l('来源 / 活动','Source / campaign')}</th><th>{l('注册','Sign-ups')}</th><th>{l('有收款记录','Recorded payers')}</th></tr></thead><tbody>{stats.growth.campaigns.map(c=><tr key={[c.source,c.medium,c.campaign].join('/')}><td>{c.source} / {c.medium} / {c.campaign}</td><td>{c.signups}</td><td>{c.payers}</td></tr>)}</tbody></table></div>
  </div>
  <div className="panel"><h2>{l('用户管理','User management')} · {total}</h2>
   <label>{l('按邮箱搜索','Search email')}<input value={q} onChange={e=>{setQ(e.target.value);setOffset(0)}} type="search" maxLength={100}/></label>
   <div className="admin-table-wrap"><table><thead><tr><th>{l('邮箱','Email')}</th><th>{l('邮箱确认','Mailbox confirmed')}</th><th>{l('订阅','Subscription')}</th><th>{l('登录权限','Access')}</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.email}</td><td>{u.email_confirmed_at?l('已确认','Confirmed'):l('未确认','Unconfirmed')}</td><td>{u.sub_plan||'free'} · {u.sub_status||'—'}</td><td><button className="secondary-button small" disabled={busy} onClick={()=>void change(u)}>{u.suspended?l('恢复','Restore'):l('暂停','Suspend')}</button></td></tr>)}</tbody></table></div>
   <button className="secondary-button small" disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-25))}>{l('上一页','Previous')}</button>{' '}
   <button className="secondary-button small" disabled={offset+25>=total} onClick={()=>setOffset(offset+25)}>{l('下一页','Next')}</button>
  </div>
  <div className="panel"><h2>{l('管理员操作记录','Admin audit log')}</h2><ul className="kv-list">{audit.map((a,i)=><li key={i}><span>{a.action} · {a.target_id}</span><small>{new Date(a.ts).toLocaleString(locale)}</small></li>)}</ul></div>
 </>
}
