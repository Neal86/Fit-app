import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { useStore } from '../storeContext'
import { useI18n } from '../i18n'
import { AuthForm } from '../components/AuthForm'
import { storeOffers, storePurchase, storeRestore } from '../lib/purchases'
import { api } from '../lib/api'

export default function NativePro() {
  const { session, isPro, account, refreshAccount } = useStore()
  const { t } = useI18n()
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
    void storeOffers(session.token).then(items=>{if(active)setOffers(items)}).catch(()=>{if(active)setError(t('Store subscriptions are unavailable. Please retry later.'))}).finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[session,reload,t])
  const run=async (item?: typeof offers[number])=>{
    if(!session)return
    setBusy(true);setError('');setMessage('')
    try {
      const result=item ? await storePurchase(session.token,item) : await storeRestore(session.token)
      await refreshAccount()
      setMessage(result.plan.pro ? t('Pro is active.') : t('No active subscription was found. Retry sync or check your store account.'))
    } catch(e) {
      if (!(e && typeof e==='object' && 'userCancelled' in e && e.userCancelled)) setError(t('Purchase or verification did not finish. If charged, sync or restore purchases instead of buying again.'))
    } finally {setBusy(false)}
  }
  const sync=async()=>{if(!session)return;setBusy(true);try{const result=await api.nativeSync(session.token);await refreshAccount();setMessage(result.plan.pro?t('Pro is active.'):t('No active subscription found.'))}catch{setError(t('Sync failed. Please retry.'))}finally{setBusy(false)}}
  const manage=Capacitor.getPlatform()==='ios'?'https://apps.apple.com/account/subscriptions':'https://play.google.com/store/account/subscriptions'
  return <section className="pro-page"><h1>OkiFit Pro</h1><p>{t('AI coaching, meal photos and personalised training plans.')}</p>
    {!session ? <AuthForm /> : <>
      {isPro ? <div className="panel"><h2>{t('Pro is active')}</h2>{account?.plan?.status==='native' ? <a className="secondary-button" href={manage}>{t('Manage store subscription')}</a> : <p>{t('Manage or cancel through the service where you subscribed.')}</p>}</div> : <>
        {loading && <p role="status">{t('Loading store prices…')}</p>}
        {offers.map(item=><article className="panel" key={item.identifier}><h2>{item.product.title}</h2><p>{item.product.description}</p><p>{item.product.priceString} · {item.packageType==='ANNUAL'?t('per year'):item.packageType==='MONTHLY'?t('per month'):item.product.subscriptionPeriod}</p><button className="primary-button" disabled={busy} onClick={()=>void run(item)}>{t('Subscribe')}</button></article>)}
        {!loading&&!offers.length&&<p>{t('No store packages are available yet.')}</p>}
      </>}
      <div className="summary-actions"><button className="secondary-button" disabled={busy} onClick={()=>void run()}>{t('Restore purchases')}</button><button className="secondary-button" disabled={busy} onClick={()=>void sync()}>{t('Sync subscription')}</button><button className="secondary-button" disabled={busy||loading} onClick={()=>setReload(x=>x+1)}>{t('Refresh packages')}</button></div>
    </>}
    <p>{t('Subscriptions renew automatically; cancel in your store account. The store confirmation shows the final price, billing period and trial eligibility. Deleting your OkiFit account does not cancel Apple or Google subscriptions; cancel them in the store first.')}</p>
    <p><a href="https://okifit.okimonkey.com/terms.html">{t('Terms')}</a> · <a href="https://okifit.okimonkey.com/privacypolicy.html">{t('Privacy')}</a></p>
    {error&&<p className="form-note warn" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  </section>
}
