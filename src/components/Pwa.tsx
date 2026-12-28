import { useSyncExternalStore } from 'react'
import { Download, Smartphone, RefreshCw, WifiOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { useStore } from '../storeContext'
import { isNativeApp } from '../native'
import { applyPwaUpdate, promptInstall, pwaSnapshot, subscribePwa } from '../lib/pwa'

function usePwa(){return useSyncExternalStore(subscribePwa,pwaSnapshot)}
export function PwaInstallLink({compact=false}:{compact?:boolean}){
  const {t}=useI18n()
  const pwa=usePwa()
  if(isNativeApp()||pwa.installed)return null
  return <Link to="/install" className={compact?'pwa-install-link':'secondary-button'}><Download size={16}/>{t('Install web app')}</Link>
}
export function PwaStatus(){
  const {t}=useI18n()
  const {state}=useStore()
  const pwa=usePwa()
  if(isNativeApp()||(pwa.online&&!pwa.update))return null
  return <div className="pwa-status" role="status">
    {!pwa.online&&<span><WifiOff size={16}/>{t('Offline: local logging still works. AI, account sync and other online features need a connection.')}</span>}
    {pwa.update&&<span><RefreshCw size={16}/>{t('An update is ready.')}<button type="button" className="secondary-button small" disabled={Boolean(state.activeSession)} onClick={applyPwaUpdate}>{state.activeSession?t('Update after workout'):t('Update and reopen')}</button></span>}
  </div>
}
export function PwaInstallPage(){
  const {t}=useI18n()
  const pwa=usePwa()
  const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  return <main className="onboarding pwa-install-page"><section className="onboarding-card narrow">
    <img className="pwa-app-icon" src="/icon-192.png" alt="okifit" width="76" height="76"/>
    <h1>{t('Install OkiFit')}</h1>
    <p>{t('Add the web app to your home screen and open it in its own window without an app store.')}</p>
    {pwa.installed?<p className="form-note ok">{t('The web app is installed.')}</p>:pwa.canInstall?<button className="primary-button wide" onClick={()=>void promptInstall()}><Download size={18}/>{t('Install now')}</button>:<div className="pwa-instructions">
      <h2><Smartphone size={18}/>{apple?t('iPhone / iPad installation'):t('Browser installation')}</h2>
      <ol>{apple?<><li>{t('Open this page in Safari.')}</li><li>{t('Open Share, then choose Add to Home Screen.')}</li><li>{t('Enable Open as Web App if offered, then tap Add.')}</li></>:<><li>{t('Open in a browser that supports web app installation, such as Chrome or Edge.')}</li><li>{t('Use the install icon in the address bar, or Install app / Add to Home screen in the menu.')}</li><li>{t('If that option is unavailable, you can still use OkiFit in the browser.')}</li></>}</ol>
    </div>}
    <p className="form-note" role="status">{pwa.ready?t('Offline resources are ready. Open the app and log locally without a connection.'):pwa.unavailable?t('Offline resources are unavailable in this environment. Use a secure address and a supported browser.'):t('Preparing offline resources; keep your connection for now.')}</p>
    <p className="pwa-health-note">{t('The web app cannot directly read Apple Health or Health Connect. Log manually or sign into the same account to view weight records synced from the native app (steps, sleep and heart data stay on the native device). AI and cloud sync require a connection.')}</p>
    <Link to="/" className="secondary-button wide">{t('Back to OkiFit')}</Link>
  </section></main>
}
