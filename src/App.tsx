import { lazy, Suspense, useState } from 'react'
import { Activity, Apple, Bot, CheckCircle2, CloudOff, Dumbbell, Home, Plus, RefreshCw, ShieldCheck, Sparkles, TrendingUp, UserRound } from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore, type SyncStatus } from './storeContext'
import { useI18n } from './i18n'
import { useHealthSync } from './lib/useHealthSync'
import { QuickAdd } from './components/QuickAdd'
import { PwaInstallPage } from './components/Pwa'
import './components/settings/settings-r7.css'
import './components/a11y/a11y-r9.css'
import { isNativeApp } from './native'
import Onboarding from './pages/Onboarding'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'

const Train = lazy(() => import('./pages/Train'))
const Challenges = lazy(() => import('./pages/Challenges'))
const Family = lazy(() => import('./pages/Family'))
const WorkoutSession = lazy(() => import('./pages/WorkoutSession'))
const WorkoutSummary = lazy(() => import('./pages/WorkoutSummary'))
const Nutrition = lazy(() => import('./pages/Nutrition'))
const Progress = lazy(() => import('./pages/Progress'))
const Coach = lazy(() => import('./pages/Coach'))
const ProfilePage = lazy(() => import('./pages/Profile'))
const Admin = lazy(() => import('./pages/Admin'))
const DeleteAccount = lazy(() => import('./pages/DeleteAccount'))
const AccountLink = lazy(() => import('./pages/AccountLink'))
const Pro = lazy(() => import('./pages/Pro'))
const Community = lazy(() => import('./pages/Community'))
const Review = lazy(() => import('./pages/Review'))

const sideNav = [
  { to: '/', label: 'Today', icon: Home },
  { to: '/train', label: 'Train', icon: Dumbbell },
  { to: '/nutrition', label: 'Food', icon: Apple },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/coach', label: 'Coach', icon: Bot },
  { to: '/community', label: 'Achievements & friends', icon: Sparkles },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

const isActive = (pathname: string, to: string) => pathname === to || (to !== '/' && pathname.startsWith(to))

export default function App() {
  const { state, toast, toastAction } = useStore()
  const { t } = useI18n()
  const { pathname, search } = useLocation()
  const [quickAdd, setQuickAdd] = useState(false)
  useHealthSync()
  const loading = <div className="page-loading" aria-busy="true">{t('Loading…')}</div>

  if (pathname === '/install' || pathname === '/install/') return isNativeApp() ? <Navigate to="/" replace /> : <PwaInstallPage />

  if (pathname === '/delete-account' || pathname === '/delete-account/') {
    return <Suspense fallback={loading}><DeleteAccount /></Suspense>
  }

  // Email links and the paywall work before and after onboarding.
  if (pathname === '/reset-password' || pathname === '/verify-email') {
    return <Suspense fallback={loading}><AccountLink />{toast && <Toast text={t(toast)} action={toastAction && { label: t(toastAction.label), run: toastAction.run }} />}</Suspense>
  }
  if (!state.profile.onboardingComplete) {
    // Public landing page for new web visitors; every other entry keeps the onboarding flow.
    let hasChallengeInvite = false
    try { hasChallengeInvite = Boolean(sessionStorage.getItem('oki-challenge-invite')) } catch { /* storage unavailable */ }
    const startRequested = new URLSearchParams(search).get('start') === '1'
    const showLanding = pathname === '/' && !isNativeApp() && !hasChallengeInvite && !startRequested
    return <>{showLanding ? <Landing /> : <Onboarding />}{toast && <Toast text={t(toast)} action={toastAction && { label: t(toastAction.label), run: toastAction.run }} />}</>
  }
  return (
    <div className="app-shell">
      <Sidebar onAdd={() => setQuickAdd(true)} />
      <MobileTopBar />
      <main className="main-content" data-functional-page>
        <Suspense fallback={loading}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/train" element={<Train />} />
            <Route path="/train/:id" element={<WorkoutSession />} />
            <Route path="/summary/:logId" element={<WorkoutSummary />} />
            <Route path="/workouts/:id" element={<LegacyWorkoutRedirect />} />
            <Route path="/nutrition" element={<Nutrition />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/coach" element={<Coach />} />
            <Route path="/profile" element={<div className="settings-r7"><ProfilePage /></div>} />
            <Route path="/pro" element={<Pro />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="/family" element={<Family />} />
            <Route path="/community" element={<Community />} />
            <Route path="/review" element={<Review />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <MobileNav onAdd={() => setQuickAdd(true)} />
      {quickAdd && <QuickAdd onClose={() => setQuickAdd(false)} />}
      {toast && <Toast text={t(toast)} action={toastAction && { label: t(toastAction.label), run: toastAction.run }} />}
    </div>
  )
}

function LegacyWorkoutRedirect() {
  const { pathname } = useLocation()
  return <Navigate to={pathname.replace('/workouts/', '/train/')} replace />
}

function Toast({ text, action }: { text: string; action?: { label: string; run: () => void } }) {
  const { notify } = useStore()
  return <div className={`toast${action ? ' with-action' : ''}`} role="status"><CheckCircle2 size={18} />{text}{action && <button className="toast-action" onClick={() => { action.run(); notify('') }}>{action.label}</button>}</div>
}

function SyncBadge({ status }: { status: SyncStatus }) {
  const { t } = useI18n()
  const map: Record<SyncStatus, { label: string; icon: typeof ShieldCheck }> = {
    local: { label: 'On this device', icon: ShieldCheck },
    syncing: { label: 'Syncing…', icon: RefreshCw },
    synced: { label: 'Backed up', icon: CheckCircle2 },
    offline: { label: 'Offline — saved locally', icon: CloudOff },
    error: { label: 'Sync paused', icon: CloudOff },
  }
  const { label, icon: Icon } = map[status]
  return <Link to="/profile" className={`sync-badge ${status}`} title={t(label)} aria-label={t(label)}><Icon size={15} /><span>{t(label)}</span></Link>
}

function ProLink({ compact }: { compact?: boolean }) {
  const { isPro } = useStore()
  const { t } = useI18n()
  if (isPro) return <span className="pro-badge small"><Sparkles size={12} />PRO</span>
  return <Link to="/pro" className={`upgrade-link${compact ? ' compact' : ''}`}><Sparkles size={14} />{compact ? 'Pro' : t('Upgrade to Pro')}</Link>
}

function Sidebar({ onAdd }: { onAdd: () => void }) {
  const { pathname } = useLocation()
  const { syncStatus } = useStore()
  const { t } = useI18n()
  return (
    <aside className="sidebar">
      <Link className="brand" to="/"><span className="brand-mark"><Activity /></span><span>okifit</span></Link>
      <button className="sidebar-add" onClick={onAdd}><Plus size={18} />{t('Log something')}</button>
      <nav>
        {sideNav.map(({ to, label, icon: Icon }) => (
          <Link key={to} className={isActive(pathname, to) ? 'nav-link active' : 'nav-link'} aria-current={isActive(pathname, to) ? 'page' : undefined} to={to}><Icon size={19} />{t(label)}</Link>
        ))}
      </nav>
      <div className="sidebar-footer"><ProLink /><SyncBadge status={syncStatus} /></div>
    </aside>
  )
}

function MobileTopBar() {
  const { state, syncStatus } = useStore()
  const { t } = useI18n()
  return (
    <div className="mobile-topbar">
      <Link className="brand small" to="/"><span className="brand-mark"><Activity /></span><span>okifit</span></Link>
      <div className="topbar-actions">
        <SyncBadge status={syncStatus} />
        <ProLink compact />
        <Link to="/coach" className="icon-button coach-button" aria-label={t('AI coach')}><Bot size={19} /></Link>
        <Link to="/community" className="icon-button community-button" aria-label={t('Achievements & friends')} title={t('Achievements & friends')}><Sparkles size={19} /></Link>
        <Link to="/profile" className="avatar-link" aria-label={t('Profile and settings')}>{(state.profile.name || 'U').slice(0, 1).toUpperCase()}</Link>
      </div>
    </div>
  )
}

function MobileNav({ onAdd }: { onAdd: () => void }) {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const item = (to: string, label: string, Icon: typeof Home) => (
    <Link key={to} className={isActive(pathname, to) ? 'active' : ''} aria-current={isActive(pathname, to) ? 'page' : undefined} to={to}><Icon /><span>{t(label)}</span></Link>
  )
  return (
    <nav className="mobile-nav" aria-label={t('Primary')}>
      {item('/', 'Today', Home)}
      {item('/train', 'Train', Dumbbell)}
      <button className="nav-add" onClick={onAdd} aria-label={t('Log something')}><Plus /></button>
      {item('/nutrition', 'Food', Apple)}
      {item('/progress', 'Progress', TrendingUp)}
    </nav>
  )
}
