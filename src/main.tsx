import { WatchBridge } from './components/WatchCompanion'
import { WidgetRoutes } from './components/WidgetRoutes'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { StoreProvider } from './store'
import { reportError } from './lib/telemetry'
import { initializeNativePlatform } from './native'
import { initPwa } from './lib/pwa'
import { PwaStatus } from './components/Pwa'
import './styles.css'
import './runtime.css'
import './native.css'
import './app.css'
import './electric-blue.css'
import './functional-layout.css'

import { captureReferral } from './lib/social'
import { resolveLang, translate } from './i18n'
captureReferral()
try {
  const invite = new URL(window.location.href).searchParams.get('join')
  if (window.location.pathname === '/challenges' && invite && /^[a-f0-9]{32}$/.test(invite)) sessionStorage.setItem('oki-challenge-invite', invite)
} catch { /* storage unavailable */ }

const appLang = resolveLang(undefined)

class ErrorBoundary extends React.Component<React.PropsWithChildren, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    reportError(error, 'render')
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="fatal-error">
          <div>
            <strong>okifit</strong>
            <h1>{translate(appLang, 'Something went wrong.')}</h1>
            <p>{translate(appLang, 'Your saved fitness data is still on this device. Reloading usually fixes this.')}</p>
            <button onClick={() => window.location.reload()}>{translate(appLang, 'Reload app')}</button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

void initializeNativePlatform()
initPwa()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <StoreProvider>
          <WatchBridge />
          <WidgetRoutes />
          <PwaStatus />
          <App />
        </StoreProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>,
)
