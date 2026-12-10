import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { AuthForm } from '../components/AuthForm'
import { storeOffers, storePurchase, storeRestore } from '../lib/purchases'
import { api } from '../lib/api'

export default function NativePro() {
  const { session, isPro, account, refreshAccount } = useStore()
  const { lang } = useI18n()
  const zh=lang==='zh'
  const [offers,setOffers]=useState<Awaited<ReturnType<typeof storeOffers>>>([])
  const [busy,setBusy]=useState(false)
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [reload,setReload]=useState(0)
  useEffect(()=>{
    let active=true
    setOffers([]);setError('')
    if (!session) return
    setLoading(true)
    void storeOffers(session.token).then(items=>{if(active)setOffers(items)}).catch(()=>{if(active)setError(zh?'商店订阅暂不可用，请稍后重试。':'Store subscriptions are unavailable. Please retry later.')}).finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[session,zh,reload])
  const run=async (item?: typeof offers[number])=>{
    if(!session)return
    setBusy(true);setError('');setMessage('')
    try {
      const result=item ? await storePurchase(session.token,item) : await storeRestore(session.token)
      await refreshAccount()
      setMessage(result.plan.pro ? (zh?'Pro 已激活。':'Pro is active.') : (zh?'暂未查到有效订阅，请重试同步或检查商店账号。':'No active subscription was found. Retry sync or check your store account.'))
    } catch(e) {
      if (!(e && typeof e==='object' && 'userCancelled' in e && e.userCancelled)) setError(zh?'购买或验证未完成。如果已付款，请点击“同步订阅”或“恢复购买”，不要重复购买。':'Purchase or verification did not finish. If charged, sync or restore purchases instead of buying again.')
    } finally {setBusy(false)}
  }
  const sync=async()=>{if(!session)return;setBusy(true);try{const result=await api.nativeSync(session.token);await refreshAccount();setMessage(result.plan.pro?(zh?'Pro 已激活。':'Pro is active.'):(zh?'未查到有效订阅。':'No active subscription found.'))}catch{setError(zh?'同步失败，请稍后重试。':'Sync failed. Please retry.')}finally{setBusy(false)}}
  const manage=Capacitor.getPlatform()==='ios'?'https://apps.apple.com/account/subscriptions':'https://play.google.com/store/account/subscriptions'
  return <section className="pro-page"><h1>OkiFit Pro</h1><p>{zh?'AI 教练、拍照记餐、个性训练计划。':'AI coaching, meal photos and personalised training plans.'}</p>
    {!session ? <AuthForm /> : <>
      {isPro ? <div className="panel"><h2>{zh?'你已开通 Pro':'Pro is active'}</h2>{account?.plan?.status==='native' ? <a className="secondary-button" href={manage}>{zh?'管理商店订阅':'Manage store subscription'}</a> : <p>{zh?'请通过原订阅渠道管理或取消订阅。':'Manage or cancel through the service where you subscribed.'}</p>}</div> : <>
        {loading && <p role="status">{zh?'读取商店价格…':'Loading store prices…'}</p>}
        {offers.map(item=><article className="panel" key={item.identifier}><h2>{item.product.title}</h2><p>{item.product.description}</p><p>{item.product.priceString} · {item.packageType==='ANNUAL'?(zh?'每年':'per year'):item.packageType==='MONTHLY'?(zh?'每月':'per month'):item.product.subscriptionPeriod}</p><button className="primary-button" disabled={busy} onClick={()=>void run(item)}>{zh?'订阅':'Subscribe'}</button></article>)}
        {!loading&&!offers.length&&<p>{zh?'商店还没有可购买套餐。':'No store packages are available yet.'}</p>}
      </>}
      <div className="summary-actions"><button className="secondary-button" disabled={busy} onClick={()=>void run()}>{zh?'恢复购买':'Restore purchases'}</button><button className="secondary-button" disabled={busy} onClick={()=>void sync()}>{zh?'同步订阅':'Sync subscription'}</button><button className="secondary-button" disabled={busy||loading} onClick={()=>setReload(x=>x+1)}>{zh?'刷新套餐':'Refresh packages'}</button></div>
    </>}
    <p>{zh?'订阅将自动续费，可在商店账号中取消。最终价格、周期及试用资格以商店确认页为准。删除 OkiFit 账号不会自动取消 Apple 或 Google 订阅，请先在商店取消。':'Subscriptions renew automatically; cancel in your store account. The store confirmation shows the final price, billing period and trial eligibility. Deleting your OkiFit account does not cancel Apple or Google subscriptions; cancel them in the store first.'}</p>
    <p><a href="https://okifit.okimonkey.com/terms.html">{zh?'服务条款':'Terms'}</a> · <a href="https://okifit.okimonkey.com/privacypolicy.html">{zh?'隐私政策':'Privacy'}</a></p>
    {error&&<p className="form-note warn" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  </section>
}
