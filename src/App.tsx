import { lazy, Suspense } from 'react'
import { Activity, Apple, Bot, CheckCircle2, CloudOff, Dumbbell, Home, RefreshCw, ShieldCheck, TrendingUp, UserRound } from 'lucide-react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore, type SyncStatus } from './storeContext'
import { useI18n } from './i18n'
import { useHealthSync } from './lib/useHealthSync'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'

const Train = lazy(() => import('./pages/Train'))
const WorkoutSession = lazy(() => import('./pages/WorkoutSession'))
const Nutrition = lazy(() => import('./pages/Nutrition'))
const Progress = lazy(() => import('./pages/Progress'))
const Coach = lazy(() => import('./pages/Coach'))
const ProfilePage = lazy(() => import('./pages/Profile'))
const Admin = lazy(() => import('./pages/Admin'))
const AccountLink = lazy(() => import('./pages/AccountLink'))

const nav = [
  { to: '/', label: 'Today', icon: Home },
  { to: '/train', label: 'Train', icon: Dumbbell },
  { to: '/nutrition', label: 'Food', icon: Apple },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/coach', label: 'Coach', icon: Bot },
]

const isActive = (pathname: string, to: string) => pathname === to || (to !== '/' && pathname.startsWith(to))

export default function App() {
  const { state, toast } = useStore()
  const { t } = useI18n()
  const { pathname } = useLocation()
  useHealthSync()
  const loading = <div className="page-loading" aria-busy="true">{t('Loading…')}</div>

  // Email links work before and after onboarding.
  if (pathname === '/reset-password' || pathname === '/verify-email') {
    return <Suspense fallback={loading}><AccountLink />{toast && <Toast text={t(toast)} />}</Suspense>
  }
  if (!state.profile.onboardingComplete) return <><Onboarding />{toast && <Toast text={t(toast)} />}</>
  return (
    <div className="app-shell">
      <Sidebar />
      <MobileTopBar />
      <main className="main-content">
        <Suspense fallback={loading}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/train" element={<Train />} />
            <Route path="/train/:id" element={<WorkoutSession />} />
            <Route path="/workouts/:id" element={<LegacyWorkoutRedirect />} />
            <Route path="/nutrition" element={<Nutrition />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/coach" element={<Coach />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <MobileNav />
      {toast && <Toast text={t(toast)} />}
    </div>
  )
}

function LegacyWorkoutRedirect() {
  const { pathname } = useLocation()
  return <Navigate to={pathname.replace('/workouts/', '/train/')} replace />
}

function Toast({ text }: { text: string }) {
  return <div className="toast" role="status"><CheckCircle2 size={18} />{text}</div>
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
  return <Link to="/profile" className={`sync-badge ${status}`}><Icon size={15} />{t(label)}</Link>
}

function Sidebar() {
  const { pathname } = useLocation()
  const { syncStatus } = useStore()
  const { t } = useI18n()
  return (
    <aside className="sidebar">
      <Link className="brand" to="/"><span className="brand-mark"><Activity /></span><span>FitFlow</span></Link>
      <nav>
        {[...nav, { to: '/profile', label: 'Profile', icon: UserRound }].map(({ to, label, icon: Icon }) => (
          <Link key={to} className={isActive(pathname, to) ? 'nav-link active' : 'nav-link'} to={to}><Icon size={19} />{t(label)}</Link>
        ))}
      </nav>
      <div className="sidebar-footer"><SyncBadge status={syncStatus} /></div>
    </aside>
  )
}

function MobileTopBar() {
  const { state, syncStatus } = useStore()
  const { t } = useI18n()
  return (
    <div className="mobile-topbar">
      <Link className="brand small" to="/"><span className="brand-mark"><Activity /></span><span>FitFlow</span></Link>
      <SyncBadge status={syncStatus} />
      <Link to="/profile" className="avatar-link" aria-label={t('Profile and settings')}>{(state.profile.name || 'U').slice(0, 1).toUpperCase()}</Link>
    </div>
  )
}

function MobileNav() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  return (
    <nav className="mobile-nav" aria-label={t('Primary')}>
      {nav.map(({ to, label, icon: Icon }) => (
        <Link key={to} className={isActive(pathname, to) ? 'active' : ''} to={to}><Icon /><span>{t(label)}</span></Link>
      ))}
    </nav>
  )
}
