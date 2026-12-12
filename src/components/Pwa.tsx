import { useSyncExternalStore } from 'react'
import { Download, Smartphone, RefreshCw, WifiOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { useStore } from '../storeContext'
import { isNativeApp } from '../native'
import { applyPwaUpdate, promptInstall, pwaSnapshot, subscribePwa } from '../lib/pwa'

function usePwa(){return useSyncExternalStore(subscribePwa,pwaSnapshot)}
export function PwaInstallLink({compact=false}:{compact?:boolean}){
  const {lang}=useI18n()
  const pwa=usePwa()
  if(isNativeApp()||pwa.installed)return null
  return <Link to="/install" className={compact?'pwa-install-link':'secondary-button'}><Download size={16}/>{lang==='zh'?'安装网页版':'Install web app'}</Link>
}
export function PwaStatus(){
  const {lang}=useI18n()
  const {state}=useStore()
  const pwa=usePwa()
  if(isNativeApp()||(pwa.online&&!pwa.update))return null
  const zh=lang==='zh'
  return <div className="pwa-status" role="status">
    {!pwa.online&&<span><WifiOff size={16}/>{zh?'离线：本地记录仍可使用；AI、账户同步等在线功能需联网。':'Offline: local logging still works. AI, account sync and other online features need a connection.'}</span>}
    {pwa.update&&<span><RefreshCw size={16}/>{zh?'新版本已准备好。':'An update is ready.'}<button type="button" className="secondary-button small" disabled={Boolean(state.activeSession)} onClick={applyPwaUpdate}>{state.activeSession?(zh?'训练结束后更新':'Update after workout'):(zh?'更新并重新打开':'Update and reopen')}</button></span>}
  </div>
}
export function PwaInstallPage(){
  const {lang}=useI18n()
  const zh=lang==='zh'
  const pwa=usePwa()
  const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  return <main className="onboarding pwa-install-page"><section className="onboarding-card narrow">
    <img className="pwa-app-icon" src="/icon-192.png" alt="okifit" width="76" height="76"/>
    <h1>{zh?'安装 OkiFit':'Install OkiFit'}</h1>
    <p>{zh?'将网页版添加到主屏幕，独立窗口打开，无需应用商店。':'Add the web app to your home screen and open it in its own window without an app store.'}</p>
    {pwa.installed?<p className="form-note ok">{zh?'网页版已安装。':'The web app is installed.'}</p>:pwa.canInstall?<button className="primary-button wide" onClick={()=>void promptInstall()}><Download size={18}/>{zh?'立即安装':'Install now'}</button>:<div className="pwa-instructions">
      <h2><Smartphone size={18}/>{apple?(zh?'iPhone / iPad 安装步骤':'iPhone / iPad installation'):(zh?'浏览器安装步骤':'Browser installation')}</h2>
      <ol>{apple?<><li>{zh?'在 Safari 中打开当前网页。':'Open this page in Safari.'}</li><li>{zh?'打开分享菜单，选择“添加到主屏幕”。':'Open Share, then choose Add to Home Screen.'}</li><li>{zh?'确认以网页 App 方式打开（如果出现该选项），然后添加。':'Enable Open as Web App if offered, then tap Add.'}</li></>:<><li>{zh?'在 Chrome 或 Edge 等支持安装的浏览器中打开。':'Open in a browser that supports web app installation, such as Chrome or Edge.'}</li><li>{zh?'使用地址栏安装图标，或浏览器菜单中的“安装应用 / 添加到主屏幕”。':'Use the install icon in the address bar, or Install app / Add to Home screen in the menu.'}</li><li>{zh?'如果没有该选项，仍可在浏览器中正常使用。':'If that option is unavailable, you can still use OkiFit in the browser.'}</li></>}</ol>
    </div>}
    <p className="form-note" role="status">{pwa.ready?(zh?'离线资源已准备好，可离线打开并记录。':'Offline resources are ready. Open the app and log locally without a connection.'):pwa.unavailable?(zh?'当前环境无法准备离线资源；请使用安全网址和支持的浏览器。':'Offline resources are unavailable in this environment. Use a secure address and a supported browser.'):(zh?'正在准备离线资源，请保持联网。':'Preparing offline resources; keep your connection for now.')}</p>
    <p className="pwa-health-note">{zh?'网页版无法直接读取 Apple 健康或 Health Connect。可手动记录，或登录同一账户查看原生 App 已同步的体重记录（步数、睡眠和心率留在原生设备）。AI 和云同步需要联网。':'The web app cannot directly read Apple Health or Health Connect. Log manually or sign into the same account to view weight records synced from the native app (steps, sleep and heart data stay on the native device). AI and cloud sync require a connection.'}</p>
    <Link to="/" className="secondary-button wide">{zh?'返回 OkiFit':'Back to OkiFit'}</Link>
  </section></main>
}
